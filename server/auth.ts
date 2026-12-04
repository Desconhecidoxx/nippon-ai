import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { Router, type Response } from 'express';
import { z } from 'zod';
import type { Db } from './db.ts';
import type { AppEnv } from './env.ts';
import {
  HttpError,
  SESSION_COOKIE,
  authMiddleware,
  currentUser,
  hashToken,
  ok,
  parseBody,
  rateLimit,
  readCookie,
  route,
} from './http.ts';

const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const KEY_LEN = 64;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, KEY_LEN);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

const registerSchema = z.object({
  name: z.string().trim().min(1, 'informe seu nome').max(60),
  email: z.string().trim().toLowerCase().email('e-mail inválido').max(120),
  password: z.string().min(8, 'a senha precisa ter pelo menos 8 caracteres').max(200),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('e-mail inválido'),
  password: z.string().min(1).max(200),
});

export function authRouter(db: Db, env: AppEnv): Router {
  const router = Router();
  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, name: 'auth' });

  const insertSession = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)');
  const purgeExpired = db.prepare('DELETE FROM sessions WHERE expires_at <= ?');

  function startSession(res: Response, userId: number): void {
    purgeExpired.run(Date.now());
    const token = crypto.randomBytes(32).toString('base64url');
    insertSession.run(hashToken(token), userId, Date.now() + SESSION_TTL_MS);
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: env.isProduction,
      maxAge: SESSION_TTL_MS,
      path: '/',
    });
  }

  router.post('/register', limiter, route(async (req, res) => {
    const input = parseBody(registerSchema, req.body);
    const exists = db.prepare('SELECT 1 FROM users WHERE email = ?').get(input.email);
    if (exists) throw new HttpError(409, 'Já existe uma conta com este e-mail.', 'email_taken');
    const hash = await hashPassword(input.password);
    const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(input.name, input.email, hash);
    const userId = Number(info.lastInsertRowid);
    db.prepare('INSERT INTO learner_memory (user_id) VALUES (?)').run(userId);
    startSession(res, userId);
    ok(res, { id: userId }, 201);
  }));

  router.post('/login', limiter, route(async (req, res) => {
    const input = parseBody(loginSchema, req.body);
    const row = db.prepare('SELECT id, password_hash FROM users WHERE email = ?').get(input.email) as
      | { id: number; password_hash: string }
      | undefined;
    // Hash anyway when the user does not exist, to keep response timing uniform.
    const valid = row ? await verifyPassword(input.password, row.password_hash) : (await hashPassword(input.password), false);
    if (!row || !valid) throw new HttpError(401, 'E-mail ou senha incorretos.', 'bad_credentials');
    startSession(res, row.id);
    ok(res, { id: row.id });
  }));

  router.post('/logout', route((req, res) => {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    ok(res, null);
  }));

  router.get('/me', authMiddleware(db), route((req, res) => {
    ok(res, currentUser(req));
  }));

  return router;
}
