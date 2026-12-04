import fs from 'node:fs';
import path from 'node:path';
import express, { type Express } from 'express';
import { authRouter } from './auth.ts';
import type { Db } from './db.ts';
import type { AppEnv } from './env.ts';
import type { AiClient } from './ai-types.ts';
import { attachClock, authMiddleware, errorHandler, HttpError, rateLimit, requireCustomHeader } from './http.ts';
import { lessonsRouter } from './lessons.ts';
import { planRouter } from './plan.ts';
import { senseiRouter } from './sensei.ts';
import { settingsRouter } from './settings.ts';
import { srsRouter } from './srs.ts';
import { statsRouter } from './stats.ts';
import { createTtsService, type TtsService, ttsRouter } from './tts.ts';

/** Same-origin only; Google Fonts is the one external source the page loads. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

export function createApp(db: Db, env: AppEnv, ai: AiClient, tts: TtsService = createTtsService(env)): Express {
  const app = express();
  app.disable('x-powered-by');
  // One proxy hop in front (Caddy on the Oracle VM, or Render's router).
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'microphone=(self), camera=()');
    res.setHeader('Content-Security-Policy', CONTENT_SECURITY_POLICY);
    next();
  });

  const api = express.Router();
  api.use(express.json({ limit: '64kb' }));
  api.use(attachClock);
  api.use(requireCustomHeader);
  api.get('/health', (_req, res) => {
    res.json({ success: true, data: { ok: true, ai: ai.configured } });
  });
  api.use('/auth', authRouter(db, env));

  const auth = authMiddleware(db);
  const general = rateLimit({ windowMs: 60 * 1000, max: 240, name: 'api' });
  api.use('/srs', auth, general, srsRouter(db));
  api.use('/sensei', auth, general, senseiRouter(db, ai));
  api.use('/plan', auth, general, planRouter(db, ai));
  api.use('/settings', auth, general, settingsRouter(db));
  api.use('/tts', auth, ttsRouter(tts));
  api.use('/', auth, general, statsRouter(db));
  api.use('/', auth, general, lessonsRouter(db, ai));
  api.use((_req, _res, next) => next(new HttpError(404, 'Rota não encontrada.', 'not_found')));
  api.use(errorHandler);
  app.use('/api', api);

  const dist = path.resolve('dist');
  if (env.isProduction && fs.existsSync(dist)) {
    // express.static skips dot-folders; Android reads /.well-known/assetlinks.json to trust the APK.
    app.use('/.well-known', express.static(path.join(dist, '.well-known'), { maxAge: '1h' }));
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  return app;
}
