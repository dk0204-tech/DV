import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  clearDemoData,
  demoRegister,
  demoRequestReset,
  demoSignIn,
  demoSignOut,
  restoreSession,
  setAcceptedMissions,
  type DemoSession,
  type RegisterInput,
} from '../services/authService';

interface AuthContextValue {
  user: DemoSession | null;
  ready: boolean;
  /** True in this build: authentication is a clearly labelled browser-only demo. */
  demo: true;
  signIn: (email: string, password: string) => Promise<DemoSession>;
  signUp: (input: RegisterInput) => Promise<DemoSession>;
  requestReset: (email: string) => Promise<{ sent: false; message: string }>;
  signOut: () => void;
  resetDemo: () => void;
  acceptMission: (missionId: string) => void;
  withdrawMission: (missionId: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DemoSession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setUser(restoreSession());
    setReady(true);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const session = await demoSignIn(email, password);
    setUser(session);
    return session;
  }, []);

  const signUp = useCallback(async (input: RegisterInput) => {
    const session = await demoRegister(input);
    setUser(session);
    return session;
  }, []);

  const requestReset = useCallback((email: string) => demoRequestReset(email), []);

  const signOut = useCallback(() => {
    demoSignOut();
    setUser(null);
  }, []);

  const resetDemo = useCallback(() => {
    clearDemoData();
    setUser(null);
  }, []);

  const acceptMission = useCallback((missionId: string) => {
    setUser((prev) => {
      if (!prev) return prev;
      if (prev.accepted.includes(missionId)) return prev;
      return setAcceptedMissions(prev, [...prev.accepted, missionId]);
    });
  }, []);

  const withdrawMission = useCallback((missionId: string) => {
    setUser((prev) => {
      if (!prev) return prev;
      return setAcceptedMissions(
        prev,
        prev.accepted.filter((id) => id !== missionId),
      );
    });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      ready,
      demo: true,
      signIn,
      signUp,
      requestReset,
      signOut,
      resetDemo,
      acceptMission,
      withdrawMission,
    }),
    [user, ready, signIn, signUp, requestReset, signOut, resetDemo, acceptMission, withdrawMission],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
