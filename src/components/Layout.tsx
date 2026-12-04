import {
  BookOpen, CalendarCheck, Dumbbell, Home, Layers, LayoutGrid, LineChart, LogOut, MessageCircle, Moon, Settings, Sun,
} from 'lucide-react';
import { useEffect, useState, type ComponentType } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { SpeechNotice } from './SpeechNotice.tsx';
import { useAuth, useUser } from '../hooks/useAuth.tsx';
import { Logo } from './Logo.tsx';
import { cx } from './ui.tsx';

interface NavItem { to: string; label: string; short?: string; jp: string; icon: ComponentType<{ className?: string }> }

const NAV: NavItem[] = [
  { to: '/', label: 'Início', jp: '家', icon: Home },
  { to: '/sensei', label: 'Sensei AI', jp: '先生', icon: MessageCircle },
  { to: '/aprender', label: 'Aprender', jp: '学', icon: BookOpen },
  { to: '/revisao', label: 'Revisão', jp: '復習', icon: Layers },
  { to: '/plano', label: 'Plano de hoje', short: 'Plano do dia', jp: '計画', icon: CalendarCheck },
  { to: '/pratica', label: 'Prática', jp: '練習', icon: Dumbbell },
  { to: '/progresso', label: 'Progresso', jp: '進歩', icon: LineChart },
  { to: '/config', label: 'Configurações', jp: '設定', icon: Settings },
];

/** Bottom tabs: Início, Aprender, Sensei (center), Revisão + a "Mais" sheet with the rest. */
const MOBILE_NAV = [NAV[0], NAV[2], NAV[1], NAV[3]];
const MORE_NAV = [NAV[4], NAV[5], NAV[6], NAV[7]];

function NavItemLink({ item, onClick }: { item: NavItem; onClick?: () => void }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.to === '/'}
      onClick={onClick}
      className={({ isActive }) => cx(
        'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] transition-colors',
        isActive ? 'bg-surface-2 text-ink font-medium' : 'text-muted hover:text-ink hover:bg-surface-2/60',
      )}
    >
      {({ isActive }) => (
        <>
          <span className={cx('absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-beni transition-opacity', isActive ? 'opacity-100' : 'opacity-0')} />
          <Icon className={cx('size-[18px]', isActive && 'text-beni')} />
          <span className="flex-1">{item.label}</span>
          <span lang="ja" className="font-jp text-[11px] text-muted/60 opacity-0 transition-opacity group-hover:opacity-100">{item.jp}</span>
        </>
      )}
    </NavLink>
  );
}

function ThemeToggle() {
  const user = useUser();
  const { updateSettings } = useAuth();
  const next = user.theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      onClick={() => void updateSettings({ theme: next })}
      className="grid size-9 place-items-center rounded-full border border-line text-muted transition hover:text-ink"
      aria-label={next === 'light' ? 'Ativar tema claro' : 'Ativar tema escuro'}
    >
      {user.theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  );
}

export function Layout() {
  const user = useUser();
  const { logout } = useAuth();
  const [more, setMore] = useState(false);
  const location = useLocation();
  useEffect(() => setMore(false), [location.pathname]);
  const inMore = MORE_NAV.some((item) => location.pathname.startsWith(item.to));
  const immersive = location.pathname.startsWith('/aula/') || location.pathname === '/sensei';

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface/60 px-4 py-6 backdrop-blur lg:flex">
        <Logo className="px-2" />
        <nav aria-label="Navegação principal" className="mt-10 flex flex-col gap-1">
          {NAV.map((item) => <NavItemLink key={item.to} item={item} />)}
        </nav>
        <div className="mt-auto flex items-center gap-3 rounded-2xl border border-line p-3">
          <div className="grid size-9 place-items-center rounded-full bg-beni/15 font-display text-sm font-bold text-beni">{user.name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="text-xs text-muted">Nível {user.level}</p>
          </div>
          <ThemeToggle />
        </div>
        <button onClick={() => void logout()} className="mt-2 flex items-center gap-2 px-3 py-2 text-sm text-muted hover:text-ink">
          <LogOut className="size-4" /> Sair
        </button>
      </aside>

      {/* Mobile top bar: brand only, navigation lives in the bottom tabs */}
      <header className="app-chrome sticky top-0 z-30 flex items-center gap-2.5 border-b border-line bg-bg/90 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] backdrop-blur lg:hidden">
        <Logo compact />
        <span className="font-display text-base font-extrabold tracking-[0.08em]">NIPPON<span className="text-beni"> AI</span></span>
        <span className="ml-auto rounded-full border border-line px-2.5 py-1 text-[11px] text-muted">Nível {user.level}</span>
      </header>

      {more && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mais opções">
          <button className="absolute inset-0 bg-black/55" aria-label="Fechar" onClick={() => setMore(false)} />
          <div className="absolute inset-x-0 bottom-0 rounded-t-3xl border-t border-line bg-surface px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-3 animate-sheet">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-line" />
            <div className="mb-4 flex items-center gap-3 px-1">
              <div className="grid size-11 place-items-center rounded-full bg-beni/15 font-display text-lg font-bold text-beni">{user.name.slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{user.name}</p>
                <p className="text-xs text-muted">Nível {user.level}</p>
              </div>
              <ThemeToggle />
            </div>
            <nav aria-label="Mais seções" className="grid grid-cols-2 gap-2">
              {MORE_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} className={({ isActive }) => cx('flex min-w-0 items-center gap-2.5 rounded-2xl border px-3.5 py-4 text-[14px] leading-tight active:scale-[0.98] transition', isActive ? 'border-beni/50 bg-beni/10 text-beni' : 'border-line bg-surface-2/50')}>
                    <Icon className="size-5 shrink-0" />
                    <span className="truncate">{item.short ?? item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <button onClick={() => void logout()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm text-muted active:bg-surface-2">
              <LogOut className="size-4" /> Sair da conta
            </button>
          </div>
        </div>
      )}

      <main className={cx('mx-auto w-full px-4 pb-28 pt-6 sm:px-8 lg:pb-12 lg:pt-10', immersive ? 'max-w-5xl' : 'max-w-6xl')}>
        <Outlet />
        <SpeechNotice />
      </main>

      {/* Mobile bottom navigation */}
      <nav aria-label="Navegação rápida" className="app-chrome fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const center = item.to === '/sensei';
          return (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => cx('flex flex-col items-center gap-1 py-2.5 text-[11px] active:scale-95 transition', isActive && !more ? 'text-beni font-medium' : 'text-muted')}>
              {center ? (
                <span className="-mt-6 grid size-12 place-items-center rounded-full bg-beni text-white shadow-[0_10px_24px_-8px_rgb(var(--beni)/0.9)]"><Icon className="size-5" /></span>
              ) : <Icon className="size-[22px]" />}
              {item.label.split(' ')[0]}
            </NavLink>
          );
        })}
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          className={cx('flex flex-col items-center gap-1 py-2.5 text-[11px] active:scale-95 transition', more || inMore ? 'text-beni font-medium' : 'text-muted')}
        >
          <LayoutGrid className="size-[22px]" />
          Mais
        </button>
      </nav>
    </div>
  );
}
