import { History, Loader2, Mic, MicOff, Plus, Send, Square, Trash2, Volume2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Markdown } from '../components/Markdown.tsx';
import { Button, Notice, cx } from '../components/ui.tsx';
import { useUser } from '../hooks/useAuth.tsx';
import { useStudyTimer } from '../hooks/useStudyTimer.ts';
import { api, streamChat } from '../lib/api.ts';
import { listen, speak, stopSpeaking, sttSupported, ttsSupported, type ListenHandle } from '../lib/speech.ts';

interface Msg { id: string; role: 'user' | 'model'; content: string; viaVoice?: boolean; pending?: boolean; error?: boolean }
interface ConvSummary { id: number; title: string; roleplay: number; updated_at: string; messages: number }
type Phase = 'idle' | 'listening' | 'thinking' | 'speaking';

const STARTERS = [
  'Quero aprender japonês do zero. Por onde começo?',
  'Me explique a diferença entre は e が.',
  'Crie 5 exercícios sobre o que eu mais erro.',
  'Vamos simular um pedido em um restaurante em Tóquio.',
  'Corrija minha frase: 私は学校に勉強します。',
];

const PHASE_LABEL: Record<Phase, string> = { idle: '', listening: 'Ouvindo você…', thinking: 'O Sensei está pensando…', speaking: 'O Sensei está falando…' };

let localId = 0;
const nextId = () => `m${++localId}`;

export default function Sensei() {
  const user = useUser();
  const [params, setParams] = useSearchParams();
  const lessonId = params.get('aula') ?? undefined;
  useStudyTimer('sensei');

  const [configured, setConfigured] = useState<boolean | null>(null);
  const [keyVar, setKeyVar] = useState('GROQ_API_KEY');
  const [conversations, setConversations] = useState<ConvSummary[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const [voiceMode, setVoiceMode] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [interim, setInterim] = useState('');
  const [voiceLang, setVoiceLang] = useState<'ja-JP' | 'pt-BR'>('pt-BR');

  const convRef = useRef<number | null>(null);
  const voiceRef = useRef(false);
  const listenRef = useRef<ListenHandle | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(() => {
    api.get<ConvSummary[]>('/sensei/conversations').then(setConversations).catch(() => undefined);
  }, []);

  useEffect(() => {
    api.get<{ configured: boolean; keyVar: string }>('/sensei/status').then((s) => { setConfigured(s.configured); setKeyVar(s.keyVar); }).catch(() => setConfigured(false));
    loadConversations();
    return () => {
      voiceRef.current = false;
      listenRef.current?.abort();
      abortRef.current?.abort();
      stopSpeaking();
    };
  }, [loadConversations]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, interim]);

  const openConversation = async (id: number) => {
    stopVoice();
    setShowHistory(false);
    setError(null);
    try {
      const data = await api.get<{ id: number; messages: { id: number; role: 'user' | 'model'; content: string; via_voice: number }[] }>(`/sensei/conversations/${id}`);
      convRef.current = data.id;
      setConversationId(data.id);
      setMessages(data.messages.map((m) => ({ id: `s${m.id}`, role: m.role, content: m.content, viaVoice: m.via_voice === 1 })));
      if (lessonId) setParams({});
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao abrir conversa.');
    }
  };

  const newConversation = () => {
    stopVoice();
    convRef.current = null;
    setConversationId(null);
    setMessages([]);
    setError(null);
    setShowHistory(false);
  };

  const deleteConversation = async (id: number) => {
    await api.del(`/sensei/conversations/${id}`).catch(() => undefined);
    if (convRef.current === id) newConversation();
    loadConversations();
  };

  /** Sends a message and streams the reply. Returns the reply text ('' on failure). */
  const send = async (text: string, viaVoice: boolean): Promise<string> => {
    const message = text.trim();
    if (!message || busy) return '';
    setBusy(true);
    setError(null);
    const replyId = nextId();
    setMessages((m) => [...m, { id: nextId(), role: 'user', content: message, viaVoice }, { id: replyId, role: 'model', content: '', pending: true }]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const full = await streamChat(
        { conversationId: convRef.current ?? undefined, message, viaVoice, lessonId: convRef.current ? undefined : lessonId },
        {
          onMeta: (id) => { convRef.current = id; setConversationId(id); },
          onDelta: (delta) => setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, content: x.content + delta } : x))),
        },
        controller.signal,
      );
      setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, pending: false } : x)));
      loadConversations();
      return full;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, pending: false, content: x.content || '(interrompido)' } : x)));
        return '';
      }
      const msg = e instanceof Error ? e.message : 'Erro ao falar com o Sensei.';
      setMessages((m) => m.map((x) => (x.id === replyId ? { ...x, pending: false, error: true, content: msg } : x)));
      setError(msg);
      return '';
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  };

  /* ── Voice conversation loop ─────────────────────────────────────────── */

  const stopVoice = () => {
    voiceRef.current = false;
    setVoiceMode(false);
    listenRef.current?.abort();
    stopSpeaking();
    setPhase('idle');
    setInterim('');
  };

  const runVoiceLoop = async () => {
    let silentTurns = 0;
    while (voiceRef.current) {
      setPhase('listening');
      setInterim('');
      const { handle, result } = listen(voiceLang, setInterim);
      listenRef.current = handle;
      let heard = '';
      try {
        heard = await result;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Falha no microfone.');
        break;
      }
      if (!voiceRef.current) break;
      setInterim('');
      if (!heard) {
        silentTurns += 1;
        if (silentTurns >= 2) { setError('Não ouvi nada por um tempo, então pausei a conversa por voz.'); break; }
        continue;
      }
      silentTurns = 0;
      setPhase('thinking');
      const reply = await send(heard, true);
      if (!voiceRef.current || !reply) break;
      setPhase('speaking');
      await speak(reply, { rate: user.voice_rate });
    }
    voiceRef.current = false;
    setVoiceMode(false);
    setPhase('idle');
  };

  const startVoice = () => {
    if (!sttSupported()) { setError('Seu navegador não suporta reconhecimento de voz. Use o Chrome, Edge ou Safari.'); return; }
    setError(null);
    stopSpeaking();
    voiceRef.current = true;
    setVoiceMode(true);
    void runVoiceLoop();
  };

  /** One-shot dictation into the text box. */
  const dictate = async () => {
    if (phase === 'listening') { listenRef.current?.stop(); return; }
    setPhase('listening');
    const { handle, result } = listen(voiceLang, (t) => setInput(t));
    listenRef.current = handle;
    try {
      const text = await result;
      if (text) setInput(text);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha no microfone.');
    } finally {
      setPhase('idle');
    }
  };

  const submit = () => {
    const text = input;
    setInput('');
    void send(text, false);
  };

  const canVoice = sttSupported() && ttsSupported();
  const empty = messages.length === 0;

  return (
    <div className="flex h-[calc(100dvh-11rem)] gap-6 lg:h-[calc(100dvh-5rem)]">
      {/* History */}
      <aside className={cx(
        'flex-col gap-2 overflow-hidden',
        showHistory ? 'fixed inset-0 z-50 flex bg-bg p-5' : 'hidden w-64 shrink-0 xl:flex',
      )}>
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Histórico</p>
          {showHistory && <button onClick={() => setShowHistory(false)} aria-label="Fechar histórico" className="grid size-9 place-items-center rounded-full border border-line"><X className="size-4" /></button>}
        </div>
        <Button variant="secondary" size="sm" icon={<Plus className="size-4" />} onClick={newConversation}>Nova conversa</Button>
        <ul className="mt-2 flex-1 space-y-1 overflow-y-auto scrollbar-thin">
          {conversations.length === 0 && <li className="px-2 text-sm text-muted">Suas conversas aparecem aqui.</li>}
          {conversations.map((c) => (
            <li key={c.id} className="group flex items-center">
              <button onClick={() => void openConversation(c.id)}
                className={cx('min-w-0 flex-1 truncate rounded-lg px-3 py-2 text-left text-sm transition', conversationId === c.id ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2/60 hover:text-ink')}>
                {c.roleplay ? '🎭 ' : ''}{c.title}
              </button>
              <button onClick={() => void deleteConversation(c.id)} aria-label={`Apagar conversa ${c.title}`} className="p-2 text-muted opacity-0 transition hover:text-beni group-hover:opacity-100 focus:opacity-100">
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Chat */}
      <section className="card flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <span lang="ja" className="grid size-10 place-items-center rounded-full bg-beni font-display text-lg font-extrabold text-white">師</span>
          <div className="min-w-0 flex-1">
            <h1 className="font-semibold leading-tight">Sensei AI</h1>
            <p className="truncate text-xs text-muted">{phase !== 'idle' ? PHASE_LABEL[phase] : lessonId && !conversationId ? 'Role-play da aula pronto para começar' : 'Seu professor particular · lembra do seu progresso'}</p>
          </div>
          <button onClick={() => setShowHistory(true)} className="grid size-9 place-items-center rounded-full border border-line text-muted xl:hidden" aria-label="Abrir histórico"><History className="size-4" /></button>
          <button onClick={newConversation} className="grid size-9 place-items-center rounded-full border border-line text-muted xl:hidden" aria-label="Nova conversa"><Plus className="size-4" /></button>
        </header>

        <div ref={scrollRef} className="flex-1 space-y-5 overflow-y-auto px-4 py-6 scrollbar-thin sm:px-8" aria-live="polite">
          {configured === false && (
            <Notice tone="warn">O Sensei AI ainda não está configurado no servidor. Adicione sua chave gratuita em <code>{keyVar}</code> no arquivo <code>.env</code> e reinicie. Instruções no README.</Notice>
          )}
          {empty && (
            <div className="mx-auto flex max-w-xl flex-col items-center py-8 text-center animate-rise">
              <p lang="ja" className="font-display text-6xl font-extrabold text-beni">先生</p>
              <h2 className="mt-4 font-display text-2xl font-extrabold">Olá, {user.name}! Sobre o que vamos estudar?</h2>
              <p className="mt-2 text-sm text-muted">Escreva em português ou japonês, ou inicie uma conversa por voz. O Sensei conhece seu nível ({user.level}) e seus erros recentes.</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {STARTERS.map((s) => (
                  <button key={s} onClick={() => void send(s, false)} disabled={busy || configured === false}
                    className="rounded-full border border-line bg-surface-2 px-4 py-2 text-sm text-muted transition hover:border-beni/40 hover:text-ink disabled:opacity-50">{s}</button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m) => (
            <div key={m.id} className={cx('flex animate-rise', m.role === 'user' ? 'justify-end' : 'justify-start')}>
              <div className={cx(
                'group relative max-w-[88%] rounded-2xl px-4 py-3 text-[15px] sm:max-w-[75%]',
                m.role === 'user' ? 'rounded-br-md bg-beni text-white' : m.error ? 'border border-beni/40 bg-beni/5 text-beni' : 'rounded-bl-md bg-surface-2',
              )}>
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{m.viaVoice && <Mic className="mr-1.5 inline size-3.5 opacity-70" />}{m.content}</p>
                ) : m.pending && !m.content ? (
                  <span className="flex items-center gap-2 text-muted"><Loader2 className="size-4 animate-spin" /> pensando…</span>
                ) : (
                  <div className={cx(m.pending && 'caret')}><Markdown text={m.content} /></div>
                )}
                {m.role === 'model' && !m.pending && !m.error && ttsSupported() && (
                  <button onClick={() => void speak(m.content, { rate: user.voice_rate })} aria-label="Ouvir resposta"
                    className="absolute -bottom-3 right-3 grid size-7 place-items-center rounded-full border border-line bg-surface text-muted opacity-0 shadow transition hover:text-beni group-hover:opacity-100 focus:opacity-100">
                    <Volume2 className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {interim && (
            <div className="flex justify-end"><p className="max-w-[75%] rounded-2xl rounded-br-md border border-dashed border-beni/50 px-4 py-3 text-[15px] text-muted">{interim}</p></div>
          )}
        </div>

        {/* Composer */}
        <footer className="border-t border-line p-3 sm:p-4">
          {error && <p role="alert" className="mb-2 px-1 text-sm text-beni">{error}</p>}
          {voiceMode ? (
            <div className="flex flex-col items-center gap-3 py-2">
              <div className="flex items-center gap-4">
                <span className={cx('grid size-16 place-items-center rounded-full text-white transition',
                  phase === 'listening' ? 'bg-beni animate-listen' : phase === 'speaking' ? 'bg-gold' : 'bg-surface-2 text-muted')}>
                  {phase === 'thinking' ? <Loader2 className="size-6 animate-spin" /> : phase === 'speaking' ? <Volume2 className="size-6" /> : <Mic className="size-6" />}
                </span>
                <div className="text-left">
                  <p className="font-medium">{PHASE_LABEL[phase] || 'Conversa por voz ativa'}</p>
                  <p className="text-xs text-muted">Fale em {voiceLang === 'ja-JP' ? 'japonês' : 'português'} · o Sensei responde em voz alta</p>
                </div>
              </div>
              <div className="flex gap-2">
                {phase === 'speaking' && <Button size="sm" variant="secondary" onClick={() => stopSpeaking()}>Pular fala</Button>}
                {phase === 'listening' && <Button size="sm" variant="secondary" onClick={() => listenRef.current?.stop()}>Terminei de falar</Button>}
                <Button size="sm" variant="danger" icon={<Square className="size-3.5" />} onClick={stopVoice}>Encerrar conversa</Button>
              </div>
            </div>
          ) : (
            <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <div className="flex flex-1 flex-col rounded-2xl border border-line bg-bg focus-within:border-beni/60">
                <textarea
                  value={input} onChange={(e) => setInput(e.target.value)} rows={1} maxLength={2000}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
                  placeholder="Escreva para o Sensei… (Shift+Enter quebra linha)"
                  aria-label="Mensagem para o Sensei"
                  className="max-h-40 min-h-12 resize-none bg-transparent px-4 py-3 text-[15px] outline-none placeholder:text-muted/70"
                />
                <div className="flex items-center gap-1 px-2 pb-2">
                  <select value={voiceLang} onChange={(e) => setVoiceLang(e.target.value as 'ja-JP' | 'pt-BR')} aria-label="Idioma do microfone"
                    className="rounded-lg bg-transparent px-2 py-1 text-xs text-muted outline-none hover:text-ink">
                    <option value="pt-BR">🎙 Português</option>
                    <option value="ja-JP">🎙 日本語</option>
                  </select>
                  {sttSupported() && (
                    <button type="button" onClick={() => void dictate()} aria-label={phase === 'listening' ? 'Parar ditado' : 'Ditar mensagem'}
                      className={cx('grid size-8 place-items-center rounded-full transition', phase === 'listening' ? 'bg-beni text-white animate-listen' : 'text-muted hover:text-ink')}>
                      {phase === 'listening' ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                    </button>
                  )}
                </div>
              </div>
              <Button type="submit" className="size-12 !px-0" disabled={!input.trim() || busy || configured === false} aria-label="Enviar"><Send className="size-4" /></Button>
            </form>
          )}
          {!voiceMode && (
            <div className="mt-2 flex items-center justify-between px-1">
              {canVoice ? (
                <button onClick={startVoice} disabled={busy || configured === false} className="inline-flex items-center gap-2 text-sm font-medium text-beni hover:underline disabled:opacity-50">
                  <Mic className="size-4" /> Iniciar conversa por voz
                </button>
              ) : <span className="text-xs text-muted">Conversa por voz indisponível neste navegador (use Chrome, Edge ou Safari).</span>}
              {busy && <button onClick={() => abortRef.current?.abort()} className="text-xs text-muted hover:text-ink">Interromper</button>}
            </div>
          )}
        </footer>
      </section>
    </div>
  );
}
