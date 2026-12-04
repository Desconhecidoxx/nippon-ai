import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.tsx';
import { Spinner } from './components/ui.tsx';
import { useAuth } from './hooks/useAuth.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { Onboarding } from './pages/Onboarding.tsx';

const Sensei = lazy(() => import('./pages/Sensei.tsx'));
const Learn = lazy(() => import('./pages/Learn.tsx'));
const ModulePage = lazy(() => import('./pages/ModulePage.tsx'));
const LessonPage = lazy(() => import('./pages/LessonPage.tsx'));
const Review = lazy(() => import('./pages/Review.tsx'));
const Plan = lazy(() => import('./pages/Plan.tsx'));
const Practice = lazy(() => import('./pages/Practice.tsx'));
const Progress = lazy(() => import('./pages/Progress.tsx'));
const Settings = lazy(() => import('./pages/Settings.tsx'));

export function App() {
  const { user, loading } = useAuth();
  if (loading) return <Spinner label="Preparando seu estudo…" />;
  if (!user) {
    return (
      <Routes>
        <Route path="*" element={<AuthPage />} />
      </Routes>
    );
  }
  if (!user.onboarded) return <Onboarding />;
  return (
    <Suspense fallback={<Spinner />}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="sensei" element={<Sensei />} />
          <Route path="aprender" element={<Learn />} />
          <Route path="aprender/:module" element={<ModulePage />} />
          <Route path="aula/:id" element={<LessonPage />} />
          <Route path="revisao" element={<Review />} />
          <Route path="plano" element={<Plan />} />
          <Route path="pratica" element={<Practice />} />
          <Route path="progresso" element={<Progress />} />
          <Route path="config" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
