import { createApp } from './app.ts';
import { openDatabase } from './db.ts';
import { loadEnv } from './env.ts';
import { createAiClient, keyVarFor } from './ai.ts';
import { createTtsService } from './tts.ts';
import { createSnapshotStore } from './snapshot.ts';

/** How often the SQLite file is copied to PostgreSQL (hosts with no disk). */
const SNAPSHOT_MS = 30_000;

const env = loadEnv();
const snapshots = env.databaseUrl ? createSnapshotStore(env.databaseUrl, env.databasePath) : null;
if (snapshots) {
  const restored = await snapshots.restore();
  console.log(restored ? '  Banco restaurado do PostgreSQL' : '  Banco novo: nada salvo no PostgreSQL ainda');
}
const db = openDatabase(env.databasePath);
const ai = createAiClient(env);
const tts = createTtsService(env);
const app = createApp(db, env, ai, tts);
const snapshotTimer = snapshots
  ? setInterval(() => void snapshots.save(db).catch((error: unknown) => console.error('Falha ao salvar o banco:', error)), SNAPSHOT_MS)
  : null;

const onListen = () => {
  console.log(`\n  NIPPON AI · API em http://localhost:${env.port}`);
  console.log(`  Banco de dados: ${env.databasePath}`);
  const provider = ai.provider === 'groq' ? 'Groq' : 'Gemini';
  console.log(ai.configured
    ? `  Sensei AI: ativo (${provider}, modelo ${ai.model})\n`
    : `  Sensei AI: DESATIVADO — defina ${keyVarFor(ai)} no arquivo .env\n`);
  const voice = 'default' in tts.voiceInfo ? `Gemini, voz ${tts.voiceInfo.default}` : `Azure, ${tts.voiceInfo.ja} + ${tts.voiceInfo.pt}`;
  const voiceKey = tts.provider === 'gemini' ? 'GEMINI_API_KEY' : 'AZURE_SPEECH_KEY';
  console.log(tts.configured
    ? `  Voz do app: ativa (${voice})\n`
    : `  Voz do app: usando a voz do navegador — defina ${voiceKey} no .env para a voz natural\n`);
};
const server = env.host ? app.listen(env.port, env.host, onListen) : app.listen(env.port, onListen);

function shutdown(): void {
  if (snapshotTimer) clearInterval(snapshotTimer);
  server.close(() => {
    void (async () => {
      try {
        if (snapshots) {
          await snapshots.save(db);
          await snapshots.close();
        }
      } catch (error: unknown) {
        console.error('Falha ao salvar o banco ao desligar:', error);
      }
      db.close();
      process.exit(0);
    })();
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
