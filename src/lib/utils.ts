/** Small shared helpers. */

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function formatLat(lat: number): string {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
}

export function formatLng(lng: number): string {
  return `${Math.abs(lng).toFixed(4)}° ${lng >= 0 ? 'E' : 'W'}`;
}

/** Split text into words -> characters for staggered typography reveals. */
export interface SplitChar {
  char: string;
  wordIndex: number;
}
export function splitChars(text: string): { words: string[]; chars: SplitChar[][] } {
  const words = text.split(/\s+/).filter(Boolean);
  return {
    words,
    chars: words.map((w, wi) => w.split('').map((char) => ({ char, wordIndex: wi }))),
  };
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export interface PasswordCheck {
  length: boolean;
  letter: boolean;
  number: boolean;
  valid: boolean;
}
export function checkPassword(pw: string): PasswordCheck {
  const length = pw.length >= 8;
  const letter = /[a-zA-Z]/.test(pw);
  const number = /\d/.test(pw);
  return { length, letter, number, valid: length && letter && number };
}

export function scrollToTopInstant(): void {
  window.scrollTo(0, 0);
}
