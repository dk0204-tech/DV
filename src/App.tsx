import { lazy, Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SoundProvider } from './context/SoundContext';
import { Cursor } from './components/ui/Cursor';
import LandingPage from './components/landing/LandingPage';

// The landing page is the initial route and stays in the main bundle. The access
// flows and the 3D world map (with its engine) load only when their route is opened.
const AccessPage = lazy(() => import('./pages/AccessPage'));
const WorldPage = lazy(() => import('./pages/WorldPage'));

export default function App() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <SoundProvider>
      <AuthProvider>
        <Cursor />
        <Suspense fallback={<div className="fixed inset-0 bg-ink" aria-hidden="true" />}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/access" element={<AccessPage />} />
            <Route path="/world" element={<WorldPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </SoundProvider>
  );
}
