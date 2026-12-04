/**
 * Short feedback sounds for right and wrong answers, synthesized with the
 * Web Audio API (no audio files to download).
 */

let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, duration: number, type: OscillatorType, volume: number): void {
  const c = context();
  if (!c) return;
  const t = c.currentTime + start;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/** A bright two-note chime. */
export function playCorrectSound(): void {
  tone(880, 0, 0.16, 'sine', 0.18);
  tone(1318.5, 0.09, 0.28, 'sine', 0.16);
}

/** A soft low double buzz. */
export function playWrongSound(): void {
  tone(220, 0, 0.14, 'triangle', 0.16);
  tone(185, 0.12, 0.22, 'triangle', 0.14);
}
