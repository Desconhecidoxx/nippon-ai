import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from '../lib/api.ts';
import { setPreferredVoice } from '../lib/appVoice.ts';

export interface User {
  id: number;
  name: string;
  email: string;
  level: 'N5' | 'N4' | 'N3' | 'N2' | 'N1';
  daily_goal_min: number;
  theme: 'dark' | 'light';
  show_romaji: number;
  voice_rate: number;
  voice_name: string | null;
  onboarded: number;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  updateSettings: (patch: Record<string, unknown>) => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function applyTheme(theme: 'dark' | 'light'): void {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0b0b0d' : '#f6f3ec');
  localStorage.setItem('nippon-theme', theme);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api.get<User>('/auth/me');
      setUser(me);
      applyTheme(me.theme);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  // The app voice speaks with the voice the student chose in Settings.
  useEffect(() => setPreferredVoice(user?.voice_name ?? null), [user?.voice_name]);

  useEffect(() => {
    void refresh();
    const onUnauthorized = () => setUser(null);
    window.addEventListener('nippon:unauthorized', onUnauthorized);
    return () => window.removeEventListener('nippon:unauthorized', onUnauthorized);
  }, [refresh]);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => undefined);
    setUser(null);
  }, []);

  const updateSettings = useCallback(async (patch: Record<string, unknown>) => {
    await api.put('/settings', patch);
    await refresh();
  }, [refresh]);

  const value = useMemo(() => ({ user, loading, refresh, logout, updateSettings }), [user, loading, refresh, logout, updateSettings]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Current user, for pages rendered behind the auth gate. */
export function useUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error('useUser requires an authenticated user');
  return user;
}
