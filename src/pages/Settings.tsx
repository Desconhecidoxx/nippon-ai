import { useEffect, useState } from 'react';
import { JLPT_LEVELS } from '../../content/types.ts';
import { DEFAULT_GEMINI_VOICE, GEMINI_VOICES } from '../../content/voices.ts';
import { Button, Card, Eyebrow, Notice, PageHeader, cx } from '../components/ui.tsx';
import { useAuth, useUser } from '../hooks/useAuth.tsx';
import { api } from '../lib/api.ts';
import { type AppVoiceStatus, appVoiceStatus } from '../lib/appVoice.ts';
import { useInstallApp } from '../lib/pwa.ts';
import { hasJapaneseVoice, speak, sttSupported, ttsSupported } from '../lib/speech.ts';

/** "ja-JP-NanamiNeural" → "Nanami". */
const voiceName = (id?: string): string => id?.split('-')[2]?.replace(/(Multilingual)?Neural.*$/, '') || id || '';

const VOICE_SAMPLE = 'Olá! Vamos estudar japonês juntos. こんにちは、よろしくお願いします。';

/** Describes the server voice for the compatibility list. */
function appVoiceLabel(status: AppVoiceStatus, chosen: string): string {
  if (status.provider === 'gemini') return `Gemini · voz ${chosen}`;
  const v = status.voices && 'ja' in status.voices ? status.voices : undefined;
  return `${voiceName(v?.ja)} · ${voiceName(v?.pt)}`;
}

function VoicePicker({ value, rate, onChange }: { value: string; rate: number; onChange: (voice: string) => void }) {
  const group = (feminine: boolean) => GEMINI_VOICES.filter((v) => v.feminine === feminine).map((v) => (
    <option key={v.id} value={v.id}>{v.id} — {v.style}</option>
  ));
  return (
    <div className="flex w-full items-center gap-2 sm:w-auto">
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Voz do app"
        className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-bg px-3 text-sm outline-none focus:border-beni sm:max-w-72">
        <optgroup label="Femininas">{group(true)}</optgroup>
        <optgroup label="Masculinas">{group(false)}</optgroup>
      </select>
      <Button size="sm" variant="secondary" onClick={() => void speak(VOICE_SAMPLE, { rate, voice: value })}>Ouvir</Button>
    </div>
  );
}

function Row({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 border-b border-line py-5 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="font-medium">{title}</p>{desc && <p className="text-sm text-muted">{desc}</p>}</div>
      <div className="min-w-0 sm:shrink-0">{children}</div>
    </div>
  );
}

function InstallRow() {
  const { state, install } = useInstallApp();
  const desc = {
    installed: 'Instalado neste aparelho. Abra pelo ícone 日 na tela inicial.',
    available: 'Coloque o NIPPON AI na tela inicial: abre em tela cheia, como um aplicativo.',
    ios: 'No iPhone: toque em Compartilhar (□↑) e depois em "Adicionar à Tela de Início".',
    unavailable: 'No celular, abra o app no Chrome e use o menu ⋮ → "Instalar app" (ou "Adicionar à tela inicial").',
  }[state];
  return (
    <Row title="App no celular" desc={desc}>
      {state === 'available' && <Button size="sm" onClick={() => void install()}>Instalar app</Button>}
      {state === 'installed' && <span className="text-sm text-ok">✅ Instalado</span>}
    </Row>
  );
}

export default function Settings() {
  const user = useUser();
  const { updateSettings, logout } = useAuth();
  const [name, setName] = useState(user.name);
  const [goal, setGoal] = useState(user.daily_goal_min);
  const [rate, setRate] = useState(user.voice_rate);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jpVoice, setJpVoice] = useState<boolean | null>(null);
  const [appVoice, setAppVoice] = useState<AppVoiceStatus | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const chosenVoice = user.voice_name ?? (appVoice?.voices && 'default' in appVoice.voices ? appVoice.voices.default : DEFAULT_GEMINI_VOICE);

  useEffect(() => {
    void hasJapaneseVoice().then(setJpVoice);
    void appVoiceStatus().then(setAppVoice);
  }, []);

  const save = async (patch: Record<string, unknown>) => {
    setError(null);
    try {
      await updateSettings(patch);
      setStatus('Salvo.');
      setTimeout(() => setStatus(null), 1500);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.');
    }
  };

  const seg = (active: boolean) => cx('h-10 rounded-full border px-4 text-sm font-medium transition', active ? 'border-beni bg-beni text-white' : 'border-line hover:border-ink/30');

  return (
    <>
      <PageHeader eyebrow="Preferências e conta" title="Configurações" jp="設定">
        {status && <span className="text-sm text-ok">{status}</span>}
      </PageHeader>
      {error && <div className="mb-4"><Notice tone="warn">{error}</Notice></div>}

      <Card className="px-6 sm:px-8">
        <Eyebrow className="pt-6">Estudo</Eyebrow>
        <Row title="Nome">
          <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void save({ name }); }}>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="h-10 rounded-xl border border-line bg-bg px-3 text-sm outline-none focus:border-beni" />
            <Button size="sm" variant="secondary" disabled={!name.trim() || name === user.name}>Salvar</Button>
          </form>
        </Row>
        <Row title="Nível JLPT" desc="Define o conteúdo do seu plano e como o Sensei fala com você.">
          <div className="flex flex-wrap gap-2">{JLPT_LEVELS.map((l) => <button key={l} className={seg(user.level === l)} onClick={() => void save({ level: l })}>{l}</button>)}</div>
        </Row>
        <Row title="Meta diária" desc={`${goal} minutos por dia`}>
          <input type="range" min={5} max={120} step={5} value={goal} onChange={(e) => setGoal(Number(e.target.value))} onPointerUp={() => void save({ dailyGoalMin: goal })} onKeyUp={() => void save({ dailyGoalMin: goal })}
            className="w-56 accent-[rgb(var(--beni))]" aria-label="Meta diária em minutos" />
        </Row>
        <Row title="Mostrar romaji" desc="Exibe a transcrição em letras latinas nas aulas e no Sensei.">
          <div className="flex gap-2">
            <button className={seg(Boolean(user.show_romaji))} onClick={() => void save({ showRomaji: true })}>Sim</button>
            <button className={seg(!user.show_romaji)} onClick={() => void save({ showRomaji: false })}>Não</button>
          </div>
        </Row>
        <Row title="Tema">
          <div className="flex gap-2">
            <button className={seg(user.theme === 'dark')} onClick={() => void save({ theme: 'dark' })}>Escuro</button>
            <button className={seg(user.theme === 'light')} onClick={() => void save({ theme: 'light' })}>Claro</button>
          </div>
        </Row>
      </Card>

      <Card className="mt-6 px-6 sm:px-8">
        <Eyebrow className="pt-6">Voz</Eyebrow>
        {appVoice?.configured && appVoice.provider === 'gemini' && (
          <Row title="Voz do app" desc="Vozes naturais do Gemini. Toque em Ouvir para comparar antes de escolher.">
            <VoicePicker value={chosenVoice} rate={rate} onChange={(voice) => {
              void save({ voiceName: voice });
              void speak(VOICE_SAMPLE, { rate, voice });
            }} />
          </Row>
        )}
        <Row title="Velocidade da fala" desc={`${rate.toFixed(2)}×`}>
          <div className="flex items-center gap-3">
            <input type="range" min={0.5} max={1.5} step={0.05} value={rate} onChange={(e) => setRate(Number(e.target.value))} onPointerUp={() => void save({ voiceRate: rate })} onKeyUp={() => void save({ voiceRate: rate })}
              className="w-44 accent-[rgb(var(--beni))]" aria-label="Velocidade da fala" />
            <Button size="sm" variant="secondary" disabled={!ttsSupported()} onClick={() => void speak('こんにちは。日本語を勉強しましょう。', { rate, lang: 'ja-JP' })}>Testar</Button>
          </div>
        </Row>
        <Row title="Compatibilidade deste navegador">
          <ul className="space-y-1 text-sm">
            <li>
              {appVoice?.configured ? '✅' : '➖'} Voz natural do app{' '}
              {appVoice?.configured
                ? <span className="text-muted">({appVoiceLabel(appVoice, chosenVoice)})</span>
                : <span className="text-muted">(não ativada no servidor: GEMINI_API_KEY)</span>}
            </li>
            <li>{ttsSupported() ? '✅' : '❌'} Voz do navegador {jpVoice === false && <span className="text-gold">(sem voz japonesa)</span>}</li>
            <li>{sttSupported() ? '✅' : '❌'} Reconhecimento de voz {!sttSupported() && <span className="text-muted">(use Chrome, Edge ou Safari)</span>}</li>
          </ul>
        </Row>
      </Card>

      <Card className="mt-6 px-6 sm:px-8">
        <Eyebrow className="pt-6">Conta</Eyebrow>
        <InstallRow />
        <Row title="E-mail" desc={user.email}><Button size="sm" variant="secondary" onClick={() => void logout()}>Sair</Button></Row>
        <Row title="Limpar memória do Sensei" desc="Apaga as anotações pedagógicas que o Sensei fez sobre você. Conversas e progresso continuam.">
          <Button size="sm" variant="secondary" onClick={() => void api.post('/settings/reset-memory').then(() => setStatus('Memória limpa.')).catch((e: Error) => setError(e.message))}>Limpar memória</Button>
        </Row>
        <Row title="Excluir conta" desc="Remove permanentemente sua conta, progresso, revisões e conversas.">
          {confirmDelete ? (
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancelar</Button>
              <Button size="sm" variant="danger" onClick={() => void api.del('/settings/account').then(() => logout()).catch((e: Error) => setError(e.message))}>Confirmar exclusão</Button>
            </div>
          ) : <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>Excluir conta</Button>}
        </Row>
      </Card>

      <p className="mt-6 text-center text-xs text-muted">
        Ordem dos traços dos kana:{' '}
        <a href="https://kanjivg.tagaini.net" target="_blank" rel="noopener noreferrer" className="underline">KanjiVG</a>
        {' '}© Ulrich Apel, licença CC BY-SA 3.0.
      </p>
    </>
  );
}
