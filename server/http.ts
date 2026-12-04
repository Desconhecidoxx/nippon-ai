import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { z, type ZodTypeAny } from 'zod';
import type { Db } from './db.ts';
import { localDate, parseTzOffset } from './time.ts';

/** Error with an HTTP status and a message that is safe to show the user. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code: string = 'error',
  ) {
    super(message);
  }
}

export interface AuthedUser {
  id: number;
  name: string;
  email: string;
  level: string;
  daily_goal_min: number;
  theme: string;
  show_romaji: number;
  voice_name: string | null;
  voice_rate: number;
  explain_lang: string;
  onboarded: number;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthedUser;
    tzOffset: number;
    today: string;
  }
}

export const SESSION_COOKIE = 'nippon_session';

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

/** Attaches the student's local date (from X-TZ-Offset) to every request. */
export const attachClock: RequestHandler = (req, _res, next) => {
  req.tzOffset = parseTzOffset(req.headers['x-tz-offset']);
  req.today = localDate(req.tzOffset);
  next();
};

/**
 * CSRF defence for cookie-authenticated mutations: the session cookie is
 * SameSite=Strict and every state-changing request must carry a custom
 * header, which browsers never send cross-site without a CORS preflight.
 */
export const requireCustomHeader: RequestHandler = (req, _res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.headers['x-requested-with'] !== 'nippon-ai') {
    return next(new HttpError(403, 'Requisição recusada.', 'csrf'));
  }
  next();
};

export function authMiddleware(db: Db): RequestHandler {
  const find = db.prepare(`
    SELECT u.id, u.name, u.email, u.level, u.daily_goal_min, u.theme, u.show_romaji, u.voice_name,
           u.voice_rate, u.explain_lang, u.onboarded
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`);
  return (req, _res, next) => {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token) return next(new HttpError(401, 'Faça login para continuar.', 'unauthenticated'));
    const row = find.get(hashToken(token), Date.now()) as AuthedUser | undefined;
    if (!row) return next(new HttpError(401, 'Sua sessão expirou. Entre novamente.', 'unauthenticated'));
    req.user = row;
    next();
  };
}

export function currentUser(req: Request): AuthedUser {
  if (!req.user) throw new HttpError(401, 'Faça login para continuar.', 'unauthenticated');
  return req.user;
}

/** Simple fixed-window in-memory rate limiter keyed by user or IP. */
export function rateLimit(opts: { windowMs: number; max: number; name: string }): RequestHandler {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req, res, next) => {
    const key = `${req.user?.id ?? req.ip}`;
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + opts.windowMs });
      if (hits.size > 10_000) {
        for (const [k, v] of hits) if (v.resetAt <= now) hits.delete(k);
      }
      return next();
    }
    if (entry.count >= opts.max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return next(new HttpError(429, 'Muitas tentativas. Aguarde um pouco e tente novamente.', `rate_${opts.name}`));
    }
    entry.count += 1;
    next();
  };
}

export function parseBody<S extends ZodTypeAny>(schema: S, body: unknown): z.infer<S> {
  const result = schema.safeParse(body);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first?.path.length ? ` (${first.path.join('.')})` : '';
    throw new HttpError(400, `Dados inválidos${where}: ${first?.message ?? 'formato incorreto'}`, 'validation');
  }
  return result.data;
}

/** Wraps async handlers so rejections reach the error middleware. */
export function route(handler: (req: Request, res: Response) => Promise<unknown> | unknown): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  };
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ success: false, error: err.message, code: err.code });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ success: false, error: 'JSON inválido.', code: 'bad_json' });
    return;
  }
  console.error(`[api] ${req.method} ${req.path} failed:`, err);
  res.status(500).json({ success: false, error: 'Erro interno do servidor. Tente novamente.', code: 'internal' });
}

export function ok<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ success: true, data });
}
