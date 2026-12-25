/**
 * MAP SOUNDTRACK — exclusive to the authenticated 3D map (/world).
 * -----------------------------------------------------------------------------
 * One controller, one audio element, no React state in the fade loop.
 *
 * Track: "Unforgettable" — French Montana feat. Swae Lee.
 * The authorised audio file lives at public/assets/audio/unforgettable.mp3
 * and is served at /assets/audio/unforgettable.mp3. VITE_SOUNDTRACK_URL is an
 * optional fallback if that file is not present (see SOUNDTRACK.md).
 * Playback always starts at 00:00 with volume 0 and a smooth fade-in.
 */
import { clamp } from '../lib/utils';

export const SOUNDTRACK = {
  title: 'UNFORGETTABLE',
  artist: 'French Montana feat. Swae Lee',
  targetVolume: 0.4,
  fadeInMs: 5000,
  fadeOutMs: 1400,
} as const;

export const SOUNDTRACK_LOCAL_SOURCE = '/assets/audio/unforgettable.mp3';

const envSource = ((import.meta.env.VITE_SOUNDTRACK_URL as string | undefined) ?? '').trim();

/** Candidate sources in priority order. Probed only when the map is entered. */
export const SOUNDTRACK_SOURCES: readonly string[] = envSource
  ? [SOUNDTRACK_LOCAL_SOURCE, envSource]
  : [SOUNDTRACK_LOCAL_SOURCE];

export type SoundtrackPlayback =
  | 'idle'
  | 'loading'
  | 'playing'
  | 'paused'
  | 'blocked'
  | 'unavailable'
  | 'error';

export interface SoundtrackState {
  playback: SoundtrackPlayback;
  /** User-selected volume (0..1). The automatic fade never changes this value. */
  volume: number;
  muted: boolean;
}

interface Fade {
  from: number;
  to: number;
  start: number;
  duration: number;
  raf: number;
  end?: () => void;
}

type Listener = () => void;

class SoundtrackController {
  private audio: HTMLAudioElement | null = null;
  private attached = false;
  private state: SoundtrackState = { playback: 'idle', volume: SOUNDTRACK.targetVolume, muted: false };
  private listeners = new Set<Listener>();

  private fade: Fade | null = null;
  private sourcePromise: Promise<string | null> | null = null;
  private attempt = 0;
  /** True once the user changed volume or mute during an automatic fade. */
  private manualVolume = false;
  private visibilityBound = false;

  getState(): SoundtrackState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private set(patch: Partial<SoundtrackState>): void {
    const next = { ...this.state, ...patch };
    if (next.playback === this.state.playback && next.volume === this.state.volume && next.muted === this.state.muted) return;
    this.state = next;
    this.listeners.forEach((l) => l());
  }

  /* ------------------------------ source lookup ------------------------------ */

  private resolveSource(): Promise<string | null> {
    if (this.sourcePromise) return this.sourcePromise;
    this.sourcePromise = (async (): Promise<string | null> => {
      for (const url of SOUNDTRACK_SOURCES) {
        try {
          const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
          const type = (res.headers.get('content-type') || '').toLowerCase();
          // A dev/preview server SPA fallback answers unknown paths with index.html.
          const isPage = type.includes('text/html') || type.includes('application/json');
          if (res.ok && !isPage) return url;
        } catch {
          // Cross-origin hosts without CORS headers block fetch, but <audio> can still play them.
          return url;
        }
      }
      return null;
    })();
    return this.sourcePromise;
  }

  /* ------------------------------ audio element ------------------------------ */

  private ensureAudio(): HTMLAudioElement {
    if (this.audio) return this.audio;
    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = true;
    audio.volume = 0;
    audio.muted = false;
    audio.dataset.mapSoundtrack = SOUNDTRACK.title.toLowerCase();
    audio.addEventListener('error', this.onAudioError);
    document.body.appendChild(audio);
    this.audio = audio;
    return audio;
  }

  private releaseAudio(): void {
    this.cancelFade();
    const audio = this.audio;
    this.audio = null;
    if (!audio) return;
    audio.removeEventListener('error', this.onAudioError);
    try {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    } catch {
      /* already torn down */
    }
    audio.remove();
  }

  private onAudioError = (): void => {
    // Decode or network failure after the element started loading.
    this.releaseAudio();
    if (this.attached) this.set({ playback: 'error' });
    else this.set({ playback: 'idle' });
  };

  /* --------------------------------- fades --------------------------------- */

  private startFade(to: number, duration: number, end?: () => void): void {
    const audio = this.audio;
    this.cancelFade();
    if (!audio) {
      end?.();
      return;
    }
    const from = audio.volume;
    if (duration <= 0 || Math.abs(to - from) < 0.001) {
      audio.volume = to;
      end?.();
      return;
    }
    const fade: Fade = { from, to, start: performance.now(), duration, raf: 0, end };
    const step = () => {
      if (this.fade !== fade) return;
      // Measure with the wall clock, not the rAF timestamp: on a heavy 3D scene the
      // frame timestamp can lag behind real time and end a fade far too early.
      const p = Math.min(1, Math.max(0, (performance.now() - fade.start) / fade.duration));
      const eased = p * p * (3 - 2 * p); // smoothstep — no abrupt jump at either end
      const a = this.audio;
      if (a) a.volume = clamp(fade.from + (fade.to - fade.from) * eased, 0, 1);
      if (p < 1) {
        fade.raf = requestAnimationFrame(step);
      } else {
        this.fade = null;
        fade.end?.();
      }
    };
    this.fade = fade;
    fade.raf = requestAnimationFrame(step);
  }

  private cancelFade(): void {
    if (!this.fade) return;
    cancelAnimationFrame(this.fade.raf);
    this.fade = null;
  }

  /** Finish the running fade at its end value (used when the tab is hidden and rAF stops). */
  private finishFade(): void {
    const fade = this.fade;
    if (!fade) return;
    cancelAnimationFrame(fade.raf);
    this.fade = null;
    if (this.audio) this.audio.volume = fade.to;
    fade.end?.();
  }

  private fadeInOnResume(): void {
    const audio = this.audio;
    if (!audio) return;
    const target = this.state.volume;
    if (this.manualVolume || this.state.muted) {
      audio.volume = target;
      return;
    }
    if (audio.volume >= target - 0.001) {
      audio.volume = target;
      return;
    }
    const remaining = Math.round(SOUNDTRACK.fadeInMs * (1 - audio.volume / Math.max(target, 0.001)));
    this.startFade(target, Math.max(600, remaining));
  }

  /* ------------------------------- lifecycle ------------------------------- */

  /** Called when the authenticated map mounts (or the session becomes authenticated). */
  attach(): void {
    if (this.attached) return;
    this.attached = true;
    this.bindVisibility();
    void this.startSession();
  }

  /** Called when the map unmounts or the session ends. Fades out, then stops and cleans up. */
  detach(): void {
    if (!this.attached) return;
    this.attached = false;
    this.attempt++;
    this.unbindVisibility();
    this.cancelFade();
    const audio = this.audio;
    if (!audio || audio.paused) {
      this.releaseAudio();
      this.set({ playback: 'idle' });
      return;
    }
    this.set({ playback: 'idle' });
    this.startFade(0, SOUNDTRACK.fadeOutMs, () => this.releaseAudio());
  }

  private async startSession(): Promise<void> {
    const attempt = ++this.attempt;
    this.cancelFade();
    this.manualVolume = false;
    this.set({ playback: 'loading', volume: SOUNDTRACK.targetVolume, muted: false });

    const url = await this.resolveSource();
    if (attempt !== this.attempt || !this.attached) return;
    if (!url) {
      this.releaseAudio();
      this.set({ playback: 'unavailable' });
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.releaseAudio();
      this.set({ playback: 'error' });
      return;
    }

    const audio = this.ensureAudio();
    try {
      audio.pause();
    } catch {
      /* ignore */
    }
    if (audio.src !== new URL(url, window.location.href).href) audio.src = url;
    try {
      audio.currentTime = 0;
    } catch {
      /* metadata not ready: a fresh source already starts at 00:00 */
    }
    audio.volume = 0;
    audio.muted = false;
    audio.loop = true;
    this.bindVisibility();
    await this.playAudio(attempt);
  }

  private async playAudio(attempt: number): Promise<void> {
    const audio = this.audio;
    if (!audio) return;
    try {
      await audio.play();
      // Never assume success: check this attempt is still current and the map still owns audio.
      if (attempt !== this.attempt || !this.attached) return;
      this.set({ playback: 'playing' });
      this.fadeInOnResume();
    } catch (err) {
      if (attempt !== this.attempt || !this.attached) return;
      const name = (err as DOMException | undefined)?.name;
      if (name === 'AbortError') return;
      if (name === 'NotAllowedError') {
        this.set({ playback: 'blocked' });
        return;
      }
      this.releaseAudio();
      this.set({ playback: 'error' });
    }
  }

  /* ----------------------------- user controls ----------------------------- */

  /** Play, resume, enable after autoplay block, or retry after a failure. */
  async play(): Promise<void> {
    if (!this.attached) return;
    const status = this.state.playback;
    if (status === 'playing' || status === 'loading') return;
    if (status === 'idle' || status === 'unavailable' || status === 'error') {
      this.attempt++;
      await this.startSession();
      return;
    }
    const audio = this.audio;
    if (!audio) return;
    const attempt = ++this.attempt;
    this.set({ playback: 'loading' });
    await this.playAudio(attempt);
  }

  pause(): void {
    const audio = this.audio;
    if (!audio || !this.attached) return;
    const status = this.state.playback;
    if (status !== 'playing' && status !== 'loading' && status !== 'blocked') return;
    this.attempt++; // invalidate a pending play() promise
    this.cancelFade();
    audio.pause();
    this.set({ playback: 'paused' });
  }

  toggleMute(): void {
    const audio = this.audio;
    if (!audio) return;
    const muted = !this.state.muted;
    // Manual action during a fade: stop the ramp and hold the user's level.
    this.cancelFade();
    this.manualVolume = true;
    audio.muted = muted;
    audio.volume = this.state.volume;
    this.set({ muted });
  }

  setVolume(value: number): void {
    if (!Number.isFinite(value)) return;
    const volume = clamp(value, 0, 1);
    const audio = this.audio;
    // Manual action during a fade: the fade stops and never overwrites this value.
    this.cancelFade();
    this.manualVolume = true;
    const unmute = volume > 0 && this.state.muted;
    if (audio) {
      audio.volume = volume;
      if (unmute) audio.muted = false;
    }
    this.set({ volume, muted: unmute ? false : this.state.muted });
  }

  /* ------------------------------- visibility ------------------------------ */

  private onVisibility = (): void => {
    // rAF stops in a hidden tab. Complete the running fade so volume never stays stuck low.
    if (document.hidden) this.finishFade();
  };

  private bindVisibility(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibility);
    this.visibilityBound = true;
  }

  private unbindVisibility(): void {
    if (!this.visibilityBound || typeof document === 'undefined') return;
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.visibilityBound = false;
  }
}

/** Single player shared by the whole app: one audio instance at a time, ever. */
export const soundtrack = new SoundtrackController();
