import { Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth.tsx';
import { prefetchSpeech, speak, ttsSupported } from '../lib/speech.ts';

/** Short texts (kana, words) are prepared as soon as their button is on screen. */
const PREFETCH_MAX_CHARS = 40;
import { cx } from './ui.tsx';

/** Plays Japanese pronunciation with the app voice (or the browser's). */
export function SpeakButton({ text, className, label = 'Ouvir pronúncia', size = 'md' }: { text: string; className?: string; label?: string; size?: 'sm' | 'md' }) {
  const { user } = useAuth();
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  const rate = user?.voice_rate ?? 0.9;

  useEffect(() => {
    const el = ref.current;
    if (!el || text.length > PREFETCH_MAX_CHARS || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        prefetchSpeech(text, { rate, lang: 'ja-JP' });
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, rate]);

  if (!ttsSupported()) return null;
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      onClick={async (e) => {
        e.stopPropagation();
        setPlaying(true);
        await speak(text, { rate, lang: 'ja-JP' });
        setPlaying(false);
      }}
      className={cx(
        'inline-grid shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-beni/50 hover:text-beni',
        size === 'sm' ? 'size-8' : 'size-10',
        playing && 'border-beni/60 text-beni animate-pop',
        className,
      )}
    >
      <Volume2 className={size === 'sm' ? 'size-3.5' : 'size-4'} />
    </button>
  );
}
