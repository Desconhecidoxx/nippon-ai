import { ArrowLeft, ArrowRight, Eye, EyeOff, Layers, MessageCircle, RotateCw, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ExerciseResult } from '../../content/exercise.ts';
import type { Lesson } from '../../content/types.ts';
import { ExerciseRunner } from '../components/exercises/ExerciseRunner.tsx';
import { Inline } from '../components/Markdown.tsx';
import { MODULE_META } from '../components/modules.ts';
import { SpeakButton } from '../components/SpeakButton.tsx';
import { Badge, Button, ButtonLink, Card, ErrorState, Eyebrow, ProgressRing, Spinner, cx } from '../components/ui.tsx';
import { useUser } from '../hooks/useAuth.tsx';
import { useAsync } from '../hooks/useAsync.ts';
import { useStudyTimer } from '../hooks/useStudyTimer.ts';
import { ApiError, api } from '../lib/api.ts';
import { buildLessonExercises } from '../lib/exercises.ts';
import { sttSupported } from '../lib/speech.ts';
import type { ModuleDetail } from '../lib/types.ts';

type Step = 'learn' | 'practice' | 'result';
interface CompleteResult { passed: boolean; score: number; addedToReview: number }

async function loadLesson(id: string): Promise<Lesson> {
  try {
    return await api.get<Lesson>(`/lessons/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'not_generated') return api.post<Lesson>(`/lessons/${id}/generate`);
    throw e;
  }
}

function LessonContent({ lesson, romaji }: { lesson: Lesson; romaji: boolean }) {
  const [showReading, setShowReading] = useState(false);
  const [showTranslation, setShowTranslation] = useState(false);
  const isKana = lesson.module === 'hiragana' || lesson.module === 'katakana';

  return (
    <div className="flex flex-col gap-6">
      {lesson.explanation.map((block, i) => (
        <Card key={i} className="p-6 sm:p-8 animate-rise">
          {block.heading && <h2 className="mb-4 font-display text-2xl font-extrabold">{block.heading}</h2>}
          <div className="space-y-3 leading-relaxed text-ink/90">{block.body.map((p, j) => <p key={j}><Inline text={p} /></p>)}</div>
          {block.table && !isKana && lesson.module !== 'kanji' && lesson.module !== 'vocabulario' && (
            <div className="mt-5 overflow-x-auto scrollbar-thin">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead><tr className="border-b border-line text-muted">{block.table.head.map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
                <tbody>{block.table.rows.map((r, k) => <tr key={k} className="border-b border-line/60">{r.map((c, m) => <td key={m} lang={m > 0 ? 'ja' : undefined} className="py-2.5 pr-4 font-jp">{c}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}
        </Card>
      ))}

      {lesson.items.length > 0 && lesson.module !== 'gramatica' && lesson.module !== 'leitura' && (
        <section>
          <Eyebrow className="mb-3">{isKana ? 'Caracteres' : lesson.module === 'kanji' ? 'Kanji da aula' : 'Para memorizar'}</Eyebrow>
          <div className={cx('grid gap-3 stagger', isKana ? 'grid-cols-3 sm:grid-cols-5' : 'sm:grid-cols-2 lg:grid-cols-3')}>
            {lesson.items.map((it) => (
              <div key={it.key} className={cx('card relative flex gap-4 p-4', isKana ? 'flex-col items-center text-center' : 'items-start')}>
                <span lang="ja" className={cx('font-jp font-medium leading-none', isKana || lesson.module === 'kanji' ? 'text-5xl' : 'text-2xl')}>{it.jp}</span>
                <div className={cx('min-w-0', !isKana && 'flex-1')}>
                  {isKana ? <p className="text-sm text-muted">{it.romaji}</p> : (
                    <>
                      {it.reading && it.reading !== it.jp && <p lang="ja" className="font-jp text-sm text-beni">{it.reading}</p>}
                      {romaji && it.romaji && <p className="text-xs text-muted">{it.romaji}</p>}
                      <p className="font-medium">{it.meaning}</p>
                      {it.onyomi && <p className="mt-1 text-xs text-muted">on: <span lang="ja" className="font-jp">{it.onyomi}</span> · kun: <span lang="ja" className="font-jp">{it.kunyomi}</span></p>}
                      {it.note && <p lang="ja" className="mt-1 text-xs text-muted">{it.note}</p>}
                    </>
                  )}
                </div>
                {!it.romaji?.startsWith('(') && <SpeakButton text={it.reading ?? it.jp} size="sm" className={isKana ? '' : 'absolute right-3 top-3'} />}
              </div>
            ))}
          </div>
        </section>
      )}

      {lesson.reading && (
        <Card className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 lang="ja" className="font-jp text-2xl font-bold">{lesson.reading.title}</h2>
            <div className="flex gap-2">
              <SpeakButton text={lesson.reading.reading ?? lesson.reading.text} label="Ouvir o texto" />
              {lesson.reading.reading && <Button size="sm" variant="secondary" onClick={() => setShowReading((v) => !v)}>{showReading ? 'Ocultar kana' : 'Mostrar kana'}</Button>}
              <Button size="sm" variant="secondary" icon={showTranslation ? <EyeOff className="size-4" /> : <Eye className="size-4" />} onClick={() => setShowTranslation((v) => !v)}>Tradução</Button>
            </div>
          </div>
          <p lang="ja" className="mt-6 font-jp text-xl leading-[2.1]">{lesson.reading.text}</p>
          {showReading && <p lang="ja" className="mt-4 rounded-xl bg-surface-2 p-4 font-jp text-base leading-loose text-muted animate-rise">{lesson.reading.reading}</p>}
          {showTranslation && <p className="mt-4 border-l-2 border-beni pl-4 text-muted animate-rise">{lesson.reading.translation}</p>}
        </Card>
      )}

      {lesson.dialogue && (
        <Card className="p-6 sm:p-8">
          <Eyebrow className="mb-4">Diálogo modelo</Eyebrow>
          <ol className="flex flex-col gap-4">
            {lesson.dialogue.map((line, i) => (
              <li key={i} className={cx('flex max-w-[85%] flex-col gap-1', i % 2 ? 'self-end items-end text-right' : 'self-start')}>
                <span className="text-[11px] uppercase tracking-wider text-muted">{line.speaker}</span>
                <div className={cx('flex items-center gap-2 rounded-2xl px-4 py-3', i % 2 ? 'bg-beni/10' : 'bg-surface-2')}>
                  <span lang="ja" className="font-jp text-lg">{line.jp}</span>
                  <SpeakButton text={line.jp} size="sm" />
                </div>
                {romaji && line.romaji && <span className="text-xs text-muted">{line.romaji}</span>}
                <span className="text-sm text-muted">{line.pt}</span>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {lesson.examples.length > 0 && !lesson.dialogue && (
        <section>
          <Eyebrow className="mb-3">Exemplos</Eyebrow>
          <ul className="card divide-y divide-line">
            {lesson.examples.map((ex, i) => (
              <li key={i} className="flex items-center gap-4 p-4 sm:px-6">
                <div className="min-w-0 flex-1">
                  <p lang="ja" className="font-jp text-xl">{ex.jp}</p>
                  {ex.reading && ex.reading !== ex.jp && <p lang="ja" className="font-jp text-sm text-beni/90">{ex.reading}</p>}
                  {romaji && ex.romaji && <p className="text-xs text-muted">{ex.romaji}</p>}
                  <p className="mt-1 text-sm text-muted">{ex.pt}</p>
                </div>
                <SpeakButton text={ex.reading ?? ex.jp} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function LessonPage() {
  const { id = '' } = useParams();
  const user = useUser();
  const navigate = useNavigate();
  const { data: lesson, error, loading, reload } = useAsync(() => loadLesson(id), [id]);
  const [step, setStep] = useState<Step>('learn');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<CompleteResult | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [nextId, setNextId] = useState<string | null>(null);
  useStudyTimer(lesson?.module ?? null);

  const exercises = useMemo(
    () => (lesson ? buildLessonExercises(lesson, { speech: sttSupported() }) : []),
    [lesson, attempt], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const finish = async (results: ExerciseResult[], score: number) => {
    if (!lesson) return;
    setStep('result');
    setSaveError(null);
    try {
      const [res, mod] = await Promise.all([
        api.post<CompleteResult>(`/lessons/${lesson.id}/complete`, { score, results }),
        api.get<ModuleDetail>(`/modules/${lesson.module}`),
      ]);
      setResult(res);
      const idx = mod.lessons.findIndex((l) => l.id === lesson.id);
      const next = mod.lessons.slice(idx + 1).find((l) => l.ready || mod.aiAvailable);
      setNextId(next?.id ?? null);
    } catch (e) {
      setResult({ passed: score >= 70, score, addedToReview: 0 });
      setSaveError(e instanceof Error ? e.message : 'Não foi possível salvar o resultado.');
    }
  };

  if (loading && !lesson) return <Spinner label={id.startsWith('gen-') ? 'O Sensei está escrevendo esta aula… (pode levar alguns segundos)' : 'Carregando aula…'} />;
  if (error || !lesson) return <ErrorState message={error ?? 'Aula não encontrada.'} onRetry={reload} />;

  const meta = MODULE_META[lesson.module];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <Link to={`/aprender/${lesson.module}`} className="inline-flex items-center gap-2 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4" /> {meta.name}</Link>
        <div className="flex gap-2">
          <Badge>{lesson.level}</Badge>
          {lesson.generated && <Badge tone="gold"><Sparkles className="size-3" /> Sensei AI</Badge>}
        </div>
      </div>

      {step === 'learn' && (
        <>
          <header className="animate-rise">
            <p lang="ja" className="font-jp text-sm tracking-[0.3em] text-beni">{meta.jp}</p>
            <h1 className="mt-1 font-display text-3xl font-extrabold sm:text-4xl">{lesson.title}</h1>
            <p className="mt-2 text-muted">{lesson.subtitle}</p>
          </header>
          <LessonContent lesson={lesson} romaji={Boolean(user.show_romaji)} />
          <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface/95 p-4 backdrop-blur lg:bottom-6">
            <p className="text-sm text-muted">{exercises.length} exercícios de avaliação · aprovação com 70%</p>
            <div className="flex gap-2">
              {lesson.scenario && <Button variant="secondary" icon={<MessageCircle className="size-4" />} onClick={() => navigate(`/sensei?aula=${lesson.id}`)}>Role-play com o Sensei</Button>}
              <Button icon={<ArrowRight className="size-4" />} disabled={exercises.length === 0} onClick={() => { setStep('practice'); window.scrollTo({ top: 0 }); }}>Começar exercícios</Button>
            </div>
          </div>
        </>
      )}

      {step === 'practice' && <ExerciseRunner key={attempt} exercises={exercises} onFinish={(r, s) => void finish(r, s)} onExit={() => setStep('learn')} />}

      {step === 'result' && (
        <Card className="mx-auto flex w-full max-w-xl flex-col items-center gap-6 p-8 text-center animate-rise">
          {!result ? <Spinner label="Salvando resultado…" /> : (
            <>
              <ProgressRing value={result.score / 100} size={160} stroke={12}>
                <div><p className="font-display text-5xl font-extrabold">{result.score}<span className="text-2xl">%</span></p></div>
              </ProgressRing>
              <div>
                <p lang="ja" className="font-display text-2xl text-beni">{result.passed ? '合格！' : 'もう一度！'}</p>
                <h2 className="mt-1 font-display text-3xl font-extrabold">{result.passed ? 'Aula concluída' : 'Quase lá'}</h2>
                <p className="mt-2 text-muted">
                  {result.passed ? 'Ótimo trabalho. ' : 'Você precisa de 70% para concluir. Revise o conteúdo e tente de novo. '}
                  {result.addedToReview > 0 && `${result.addedToReview} itens entraram no seu baralho de revisão espaçada.`}
                </p>
                {saveError && <p className="mt-2 text-sm text-beni">{saveError}</p>}
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <Button variant="secondary" icon={<RotateCw className="size-4" />} onClick={() => { setAttempt((a) => a + 1); setResult(null); setStep(result.passed ? 'practice' : 'learn'); }}>
                  {result.passed ? 'Refazer exercícios' : 'Rever a aula'}
                </Button>
                <ButtonLink to="/revisao" variant="secondary" icon={<Layers className="size-4" />}>Revisar agora</ButtonLink>
                {nextId && result.passed && (
                  <Button icon={<ArrowRight className="size-4" />} onClick={() => { setStep('learn'); setResult(null); navigate(`/aula/${nextId}`); }}>Próxima aula</Button>
                )}
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
