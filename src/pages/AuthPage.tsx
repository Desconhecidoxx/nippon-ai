import { useState, type FormEvent } from 'react';
import { Logo } from '../components/Logo.tsx';
import { Button } from '../components/ui.tsx';
import { useAuth } from '../hooks/useAuth.tsx';
import { api } from '../lib/api.ts';

const FEATURES = [
  ['先生', 'Sensei AI 24h', 'Converse por texto ou voz com um professor que lembra das suas dificuldades.'],
  ['復習', 'Repetição espaçada', 'Algoritmo FSRS agenda cada revisão no momento certo.'],
  ['道', 'Do zero ao N1', 'Hiragana, kanji, gramática, leitura, escuta e conversação.'],
] as const;

export function AuthPage() {
  const { refresh } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await api.post(`/auth/${mode}`, {
        ...(mode === 'register' ? { name: String(form.get('name') ?? '') } : {}),
        email: String(form.get('email') ?? ''),
        password: String(form.get('password') ?? ''),
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar.');
    } finally {
      setBusy(false);
    }
  };

  const input = 'h-12 w-full rounded-xl border border-line bg-surface px-4 text-[15px] outline-none transition placeholder:text-muted/70 focus:border-beni';

  return (
    <div className="grid min-h-dvh grid-cols-1 lg:grid-cols-[1.1fr_1fr]">
      <section className="seigaiha relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-14">
        <Logo />
        <div className="relative z-10 max-w-lg">
          <p lang="ja" className="font-display text-[88px] font-extrabold leading-none text-beni">一歩ずつ。</p>
          <p className="mt-4 font-display text-3xl font-extrabold leading-tight">Um passo de cada vez, do primeiro kana à fluência.</p>
          <ul className="mt-12 space-y-6">
            {FEATURES.map(([jp, title, text]) => (
              <li key={title} className="flex gap-4">
                <span lang="ja" className="grid size-12 shrink-0 place-items-center rounded-xl border border-line bg-bg font-display text-lg text-beni">{jp}</span>
                <div><p className="font-semibold">{title}</p><p className="text-sm text-muted">{text}</p></div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted">Seus dados ficam no seu próprio servidor.</p>
        <span aria-hidden lang="ja" className="vertical-jp pointer-events-none absolute right-10 top-12 font-display text-6xl text-ink/[0.04]">日本語を学ぶ</span>
      </section>

      <section className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm animate-rise">
          <Logo className="mb-10 lg:hidden" />
          <h1 className="font-display text-3xl font-extrabold">{mode === 'register' ? 'Crie sua conta' : 'Bem-vindo de volta'}</h1>
          <p className="mt-2 text-muted">{mode === 'register' ? 'Comece a aprender japonês hoje.' : 'Continue de onde parou.'}</p>
          <form className="mt-8 flex flex-col gap-4" onSubmit={submit}>
            {mode === 'register' && (
              <label className="flex flex-col gap-1.5 text-sm">Nome
                <input name="name" required maxLength={60} autoComplete="given-name" className={input} placeholder="Como quer ser chamado" />
              </label>
            )}
            <label className="flex flex-col gap-1.5 text-sm">E-mail
              <input name="email" type="email" required autoComplete="email" className={input} placeholder="voce@email.com" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm">Senha
              <input name="password" type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} className={input} placeholder={mode === 'register' ? 'Mínimo de 8 caracteres' : ''} />
            </label>
            {error && <p role="alert" className="rounded-xl bg-beni/10 px-4 py-3 text-sm text-beni">{error}</p>}
            <Button type="submit" size="lg" loading={busy} className="mt-2">{mode === 'register' ? 'Criar conta' : 'Entrar'}</Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted">
            {mode === 'register' ? 'Já tem conta?' : 'Ainda não tem conta?'}{' '}
            <button type="button" className="font-medium text-beni hover:underline" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(null); }}>
              {mode === 'register' ? 'Entrar' : 'Criar conta'}
            </button>
          </p>
        </div>
      </section>
    </div>
  );
}
