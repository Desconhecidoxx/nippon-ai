/**
 * Typed client for the NIPPON AI API. All calls carry the CSRF header and
 * the student's time-zone offset; failures become `ApiError` with a message
 * safe to show in the UI.
 */

export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly code: string) {
    super(message);
  }
}

const headers = (): Record<string, string> => ({
  'Content-Type': 'application/json',
  'X-Requested-With': 'nippon-ai',
  'X-TZ-Offset': String(new Date().getTimezoneOffset()),
});

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: headers(),
      credentials: 'same-origin',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Sem conexão com o servidor. Verifique se ele está rodando e tente de novo.', 'offline');
  }
  let payload: { success?: boolean; data?: T; error?: string; code?: string } = {};
  try {
    payload = await res.json();
  } catch {
    /* non-JSON (e.g. proxy error page) */
  }
  if (!res.ok || payload.success === false) {
    if (res.status === 401 && path !== '/auth/me') window.dispatchEvent(new Event('nippon:unauthorized'));
    throw new ApiError(res.status, payload.error ?? `Erro inesperado (${res.status}).`, payload.code ?? 'error');
  }
  return payload.data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};

export interface ChatStreamHandlers {
  onMeta: (conversationId: number) => void;
  onDelta: (text: string) => void;
}

/**
 * Sends a message to the Sensei and streams the reply (Server-Sent Events
 * over a POST response). Resolves with the full text.
 */
export async function streamChat(
  body: { conversationId?: number; message: string; viaVoice: boolean; lessonId?: string },
  handlers: ChatStreamHandlers,
  signal?: AbortSignal,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch('/api/sensei/chat', { method: 'POST', headers: headers(), body: JSON.stringify(body), signal, credentials: 'same-origin' });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'Sem conexão com o servidor.', 'offline');
  }
  if (!res.ok || !res.body) {
    let message = `Erro ${res.status}`;
    let code = 'error';
    try {
      const j = await res.json();
      message = j.error ?? message;
      code = j.code ?? code;
    } catch { /* ignore */ }
    throw new ApiError(res.status, message, code);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const block = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const event = /^event: (.+)$/m.exec(block)?.[1];
      const dataLine = /^data: (.+)$/m.exec(block)?.[1];
      if (!event || !dataLine) continue;
      const data = JSON.parse(dataLine);
      if (event === 'meta') handlers.onMeta(data.conversationId);
      else if (event === 'delta') {
        full += data.text;
        handlers.onDelta(data.text);
      } else if (event === 'error') throw new ApiError(502, data.error, 'ai_error');
    }
  }
  return full;
}
