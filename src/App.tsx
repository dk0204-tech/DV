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

  // Fetch the map route chunk once the page is idle, or as soon as a /world link
  // is hovered, pressed or focused. The initial landing load stays lightweight
  // and Enter World does not wait on the network for long.
  useEffect(() => {
    const preload = () => {
      void import('./pages/WorldPage');
    };
    const onIntent = (event: Event) => {
      const target = event.target as Element | null;
      if (target && typeof target.closest === 'function' && target.closest('a[href^="/world"]')) preload();
    };
    const idle = window.setTimeout(preload, 800);
    window.addEventListener('pointerover', onIntent, { passive: true });
    window.addEventListener('pointerdown', onIntent, { passive: true });
    window.addEventListener('touchstart', onIntent, { passive: true });
    window.addEventListener('focusin', onIntent);
    return () => {
      window.clearTimeout(idle);
      window.removeEventListener('pointerover', onIntent);
      window.removeEventListener('pointerdown', onIntent);
      window.removeEventListener('touchstart', onIntent);
      window.removeEventListener('focusin', onIntent);
    };
  }, []);

  return (
    <SoundProvider>
      <AuthProvider>
        <Cursor />
        <Suspense fallback={null}>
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
