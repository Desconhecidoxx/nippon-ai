/**
 * Gemini's 30 prebuilt voices with the style Google gives each one.
 * The docs give no gender; the grouping below follows how they sound in AI
 * Studio. Students can preview any of them in Settings.
 */
export interface VoiceOption {
  id: string;
  style: string;
  feminine: boolean;
}

export const GEMINI_VOICES: readonly VoiceOption[] = [
  { id: 'Kore', style: 'firme', feminine: true },
  { id: 'Aoede', style: 'leve', feminine: true },
  { id: 'Leda', style: 'jovial', feminine: true },
  { id: 'Zephyr', style: 'luminosa', feminine: true },
  { id: 'Sulafat', style: 'calorosa', feminine: true },
  { id: 'Despina', style: 'suave', feminine: true },
  { id: 'Achernar', style: 'delicada', feminine: true },
  { id: 'Vindemiatrix', style: 'gentil', feminine: true },
  { id: 'Callirrhoe', style: 'tranquila', feminine: true },
  { id: 'Autonoe', style: 'luminosa', feminine: true },
  { id: 'Erinome', style: 'clara', feminine: true },
  { id: 'Laomedeia', style: 'animada', feminine: true },
  { id: 'Gacrux', style: 'madura', feminine: true },
  { id: 'Pulcherrima', style: 'expressiva', feminine: true },
  { id: 'Puck', style: 'animada', feminine: false },
  { id: 'Charon', style: 'informativa', feminine: false },
  { id: 'Fenrir', style: 'empolgada', feminine: false },
  { id: 'Orus', style: 'firme', feminine: false },
  { id: 'Enceladus', style: 'sussurrada', feminine: false },
  { id: 'Iapetus', style: 'clara', feminine: false },
  { id: 'Umbriel', style: 'tranquila', feminine: false },
  { id: 'Algieba', style: 'suave', feminine: false },
  { id: 'Algenib', style: 'grave', feminine: false },
  { id: 'Rasalgethi', style: 'informativa', feminine: false },
  { id: 'Alnilam', style: 'firme', feminine: false },
  { id: 'Schedar', style: 'equilibrada', feminine: false },
  { id: 'Achird', style: 'amigável', feminine: false },
  { id: 'Zubenelgenubi', style: 'descontraída', feminine: false },
  { id: 'Sadachbia', style: 'viva', feminine: false },
  { id: 'Sadaltager', style: 'culta', feminine: false },
];

export const GEMINI_VOICE_IDS = GEMINI_VOICES.map((v) => v.id) as [string, ...string[]];

export const DEFAULT_GEMINI_VOICE = 'Kore';

export const isGeminiVoice = (id: string): boolean => GEMINI_VOICE_IDS.includes(id);
