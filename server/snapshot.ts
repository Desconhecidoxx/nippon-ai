import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import type { Db } from './db.ts';

/**
 * Keeps the SQLite file alive on hosts without a persistent disk (Render free):
 * the whole database is stored as one row in a PostgreSQL table, restored when
 * the server starts and saved again periodically and on shutdown.
 */

const TABLE = 'nippon_db_snapshot';

export interface SnapshotStore {
  /** Writes the stored copy to `filePath`. Returns false when there is none yet. */
  restore(): Promise<boolean>;
  /** Stores a consistent copy of `db`. Calls are serialized. */
  save(db: Db): Promise<void>;
  close(): Promise<void>;
}

const sqlQuote = (value: string): string => `'${value.replace(/'/g, "''")}'`;

export function createSnapshotStore(databaseUrl: string, filePath: string): SnapshotStore {
  // Render's internal hostname (no dots, e.g. dpg-xxx-a) does not use SSL; external hosts do.
  const host = new URL(databaseUrl).hostname;
  const useSsl = host.includes('.') && !/localhost|127\.0\.0\.1/.test(host);
  const pool = new pg.Pool({ connectionString: databaseUrl, max: 1, ssl: useSsl ? { rejectUnauthorized: true } : false });
  let queue: Promise<void> = Promise.resolve();

  const ensureTable = () => pool.query(
    `CREATE TABLE IF NOT EXISTS ${TABLE} (id INTEGER PRIMARY KEY, data BYTEA NOT NULL, saved_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  );

  async function restore(): Promise<boolean> {
    await ensureTable();
    const { rows } = await pool.query<{ data: Buffer }>(`SELECT data FROM ${TABLE} WHERE id = 1`);
    if (rows.length === 0) return false;
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(filePath + suffix, { force: true });
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, rows[0].data);
    return true;
  }

  async function save(db: Db): Promise<void> {
    const copy = `${filePath}.snapshot`;
    fs.rmSync(copy, { force: true });
    db.exec(`VACUUM INTO ${sqlQuote(copy)}`);
    const data = fs.readFileSync(copy);
    fs.rmSync(copy, { force: true });
    await pool.query(
      `INSERT INTO ${TABLE} (id, data, saved_at) VALUES (1, $1, now())
       ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, saved_at = now()`,
      [data],
    );
  }

  return {
    restore,
    save(db) {
      const run = queue.then(() => save(db));
      queue = run.catch(() => undefined);
      return run;
    },
    async close() {
      await queue;
      await pool.end();
    },
  };
}
