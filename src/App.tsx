import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { SoundProvider } from './context/SoundContext';
import { Cursor } from './components/ui/Cursor';
import LandingPage from './components/landing/LandingPage';
import AccessPage from './pages/AccessPage';
import WorldPage from './pages/WorldPage';

export default function App() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  return (
    <SoundProvider>
      <AuthProvider>
        <Cursor />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/access" element={<AccessPage />} />
          <Route path="/world" element={<WorldPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </SoundProvider>
  );
}
