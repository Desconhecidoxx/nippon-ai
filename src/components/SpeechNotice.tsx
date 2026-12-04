import { VolumeX, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TTS_PROBLEM_EVENT } from '../lib/speech.ts';

const AUTO_HIDE_MS = 15_000;

/** Floating notice shown when the browser could not play audio, saying why and what to do. */
export function SpeechNotice() {
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const onProblem = (e: Event) => setMessage((e as CustomEvent<{ message: string }>).detail.message);
    window.addEventListener(TTS_PROBLEM_EVENT, onProblem);
    return () => window.removeEventListener(TTS_PROBLEM_EVENT, onProblem);
  }, []);

  useEffect(() => {
    if (!message) return undefined;
    const id = setTimeout(() => setMessage(null), AUTO_HIDE_MS);
    return () => clearTimeout(id);
  }, [message]);

  if (!message) return null;
  return (
    <div role="alert" className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-lg items-start gap-3 rounded-2xl border border-gold/40 bg-surface px-4 py-3 text-sm shadow-2xl animate-rise lg:bottom-6">
      <VolumeX className="mt-0.5 size-4 shrink-0 text-gold" />
      <p className="flex-1">{message}</p>
      <button type="button" onClick={() => setMessage(null)} aria-label="Fechar aviso" className="text-muted hover:text-ink">
        <X className="size-4" />
      </button>
    </div>
  );
}
