/**
 * authService — DEMO authentication adapter (frontend only).
 * -----------------------------------------------------------------------------
 * There is NO server in this build. Nothing here proves identity. It stores a
 * clearly labelled demo profile and session in localStorage. Passwords are
 * validated but NEVER stored or sent anywhere.
 *
 * A real authentication provider can replace this module later: keep the same
 * exported function names and return types, and the UI does not change.
 */
import { EMAIL_RE, checkPassword, sleep } from '../lib/utils';

export interface DemoProfile {
  name: string;
  email: string;
  teamName: string;
  teamSize: number;
  createdAt: string;
}

export interface DemoSession {
  demo: true;
  email: string;
  name: string;
  teamName: string;
  teamSize: number;
  method: 'signin' | 'register';
  startedAt: string;
  /** Mission ids the demo user marked as registered (stored in this browser only). */
  accepted: string[];
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  teamName: string;
  teamSize: number;
}

export interface FieldErrors {
  [field: string]: string | undefined;
}

export const DEMO_ACCOUNT = {
  email: 'demo@datavista.dev',
  password: 'datavista26',
};

const SESSION_KEY = 'datavista.demo.session.v1';
const PROFILE_KEY = 'datavista.demo.profile.v1';

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* storage may be blocked (private mode); the demo still works in memory */
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

function writeSession(session: DemoSession): void {
  safeSet(SESSION_KEY, JSON.stringify(session));
}

function writeProfile(profile: DemoProfile): void {
  safeSet(PROFILE_KEY, JSON.stringify(profile));
}

export function restoreSession(): DemoSession | null {
  const raw = safeGet(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as DemoSession;
    if (!parsed || parsed.demo !== true || !parsed.email) return null;
    return { ...parsed, accepted: Array.isArray(parsed.accepted) ? parsed.accepted : [] };
  } catch {
    return null;
  }
}

export function loadProfile(): DemoProfile | null {
  const raw = safeGet(PROFILE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as DemoProfile;
  } catch {
    return null;
  }
}

export function validateRegister(input: RegisterInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.fullName.trim() || input.fullName.trim().length < 2) {
    errors.fullName = 'Enter your full name.';
  }
  if (!EMAIL_RE.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  const pw = checkPassword(input.password);
  if (!pw.valid) {
    errors.password = 'Use 8+ characters with at least one letter and one number.';
  }
  if (input.confirmPassword !== input.password || !input.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }
  if (!input.teamName.trim() || input.teamName.trim().length < 2) {
    errors.teamName = 'Enter a team name (2+ characters).';
  }
  if (![1, 2, 3, 4].includes(input.teamSize)) {
    errors.teamSize = 'Choose a team size from 1 to 4.';
  }
  return errors;
}

export function validateSignIn(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!EMAIL_RE.test(email.trim())) errors.email = 'Enter a valid email address.';
  if (!password) errors.password = 'Enter your password.';
  else if (password.length < 6) errors.password = 'Password must be at least 6 characters.';
  return errors;
}

/** DEMO sign-in: any valid email + 6+ character password opens a demo session. */
export async function demoSignIn(email: string, password: string): Promise<DemoSession> {
  const errors = validateSignIn(email, password);
  if (Object.keys(errors).length > 0) {
    throw Object.assign(new Error('Check the highlighted fields.'), { fields: errors });
  }
  await sleep(900);
  const cleanEmail = email.trim().toLowerCase();
  const profile = loadProfile();
  const known = profile && profile.email.toLowerCase() === cleanEmail ? profile : null;
  const session: DemoSession = {
    demo: true,
    email: cleanEmail,
    name: known?.name ?? cleanEmail.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
    teamName: known?.teamName ?? 'Solo Crew',
    teamSize: known?.teamSize ?? 1,
    method: 'signin',
    startedAt: new Date().toISOString(),
    accepted: [],
  };
  writeSession(session);
  return session;
}

/** DEMO registration: stores a profile in this browser only. No password is stored. */
export async function demoRegister(input: RegisterInput): Promise<DemoSession> {
  const errors = validateRegister(input);
  if (Object.keys(errors).length > 0) {
    throw Object.assign(new Error('Check the highlighted fields.'), { fields: errors });
  }
  await sleep(1100);
  const profile: DemoProfile = {
    name: input.fullName.trim(),
    email: input.email.trim().toLowerCase(),
    teamName: input.teamName.trim(),
    teamSize: input.teamSize,
    createdAt: new Date().toISOString(),
  };
  writeProfile(profile);
  const session: DemoSession = {
    demo: true,
    email: profile.email,
    name: profile.name,
    teamName: profile.teamName,
    teamSize: profile.teamSize,
    method: 'register',
    startedAt: new Date().toISOString(),
    accepted: [],
  };
  writeSession(session);
  return session;
}

/** DEMO reset: validates the address and reports success. No email is sent. */
export async function demoRequestReset(email: string): Promise<{ sent: false; message: string }> {
  if (!EMAIL_RE.test(email.trim())) {
    throw Object.assign(new Error('Enter a valid email address.'), {
      fields: { email: 'Enter a valid email address.' },
    });
  }
  await sleep(800);
  return {
    sent: false,
    message: 'Demo build: no reset email is sent. A live build would send a secure link to this address.',
  };
}

export function demoSignOut(): void {
  safeRemove(SESSION_KEY);
}

export function setAcceptedMissions(session: DemoSession, accepted: string[]): DemoSession {
  const next = { ...session, accepted };
  writeSession(next);
  return next;
}

/** Clears demo data. Used by the "reset demo" control in the profile panel. */
export function clearDemoData(): void {
  safeRemove(SESSION_KEY);
  safeRemove(PROFILE_KEY);
}
