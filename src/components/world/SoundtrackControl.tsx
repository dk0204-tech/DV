import { useEffect, useRef, useState } from 'react';
import { useSoundtrack } from '../../hooks/useSoundtrack';
import { cn } from '../../lib/utils';

interface SoundtrackControlProps {
  /** True only on the map page with an authenticated session. */
  authenticated: boolean;
}

function PlayIcon({ paused }: { paused: boolean }) {
  return paused ? (
    <svg width="12" height="13" viewBox="0 0 12 13" fill="none" aria-hidden="true">
      <path d="M2.2 1.4 10.6 6.5 2.2 11.6V1.4Z" fill="currentColor" />
    </svg>
  ) : (
    <svg width="12" height="13" viewBox="0 0 12 13" fill="none" aria-hidden="true">
      <path d="M2.5 1.6v9.8M9.5 1.6v9.8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2 6.1h2.6L8.3 3v10L4.6 9.9H2V6.1Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      {muted ? (
        <path d="m10.6 6.3 3.2 3.4M13.8 6.3l-3.2 3.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      ) : (
        <path d="M10.6 5.4a3.7 3.7 0 0 1 0 5.2M12.4 3.8a6.1 6.1 0 0 1 0 8.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      )}
    </svg>
  );
}

function statusLabel(playback: string, authenticated: boolean): string {
  if (!authenticated) return playback === 'idle' ? 'SIGN IN TO PLAY' : 'SIGN IN TO PLAY';
  switch (playback) {
    case 'loading':
      return 'LOADING';
    case 'playing':
      return 'PLAYING';
    case 'paused':
      return 'PAUSED';
    case 'blocked':
      return 'ENABLE SOUNDTRACK';
    case 'unavailable':
      return 'SOURCE NOT CONFIGURED';
    case 'error':
      return 'AUDIO UNAVAILABLE';
    default:
      return 'IDLE';
  }
}

/** Compact soundtrack control for the 3D map HUD (fits the DATAVISTA HUD language). */
export function SoundtrackControl({ authenticated }: SoundtrackControlProps) {
  const { state, play, pause, toggleMute, setVolume, title, artist } = useSoundtrack(authenticated);
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const blocked = authenticated && state.playback === 'blocked';
  const playing = authenticated && state.playback === 'playing';
  const label = statusLabel(state.playback, authenticated);
  const canControl = authenticated && ['playing', 'paused', 'blocked'].includes(state.playback);
  const canPlay = authenticated && ['playing', 'paused', 'blocked', 'error'].includes(state.playback);
  const failure = authenticated && (state.playback === 'unavailable' || state.playback === 'error');
  const accent = blocked || failure ? 'text-amber/90' : playing ? 'text-amber/90' : 'text-cream/45';

  const onPill = () => {
    if (!authenticated) {
      setOpen((v) => !v);
      return;
    }
    if (blocked) {
      play();
      return;
    }
    setOpen((v) => !v);
  };

  return (
    <div
      ref={rootRef}
      className="absolute bottom-5 left-5 z-30 max-sm:fixed max-sm:bottom-auto max-sm:left-3 max-sm:top-[72px] max-sm:z-40"
      data-soundtrack-control
      data-status={state.playback}
    >
      <div className="flex items-center gap-0.5 rounded-full border border-cream/15 bg-[#15162e]/75 p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={onPill}
          aria-expanded={blocked ? undefined : open}
          aria-haspopup="dialog"
          aria-label={`Map soundtrack, ${title}, ${artist}, ${label.toLowerCase()}`}
          data-cursor={blocked ? 'ENABLE SOUNDTRACK' : 'SOUNDTRACK'}
          className="flex min-w-0 items-center gap-2.5 rounded-full py-1 pl-2 pr-2.5 text-left transition-colors hover:bg-cream/5"
        >
          <span className={cn('st-bars', playing && 'is-playing')} aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
          </span>
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="t-mono-sm !tracking-[0.16em] text-cream">{title}</span>
            <span className={cn('font-mono text-[8.5px] uppercase tracking-[0.14em] sm:hidden', accent)}>{label}</span>
            <span className="hidden max-w-[150px] truncate font-mono text-[8.5px] uppercase tracking-[0.14em] text-cream/45 sm:block">
              {blocked || failure ? label : artist}
            </span>
          </span>
          <span className={cn('hidden pl-1 font-mono text-[8.5px] uppercase tracking-[0.14em] sm:inline', accent)}>{label}</span>
        </button>

        <button
          type="button"
          onClick={() => (playing || state.playback === 'loading' ? pause() : play())}
          disabled={!canPlay}
          aria-label={playing ? 'Pause map soundtrack' : 'Play map soundtrack'}
          data-cursor={playing ? 'PAUSE' : 'PLAY'}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-cream/80 transition-colors hover:bg-amber hover:text-ink disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-cream/80"
        >
          <PlayIcon paused={!playing} />
        </button>
        <button
          type="button"
          onClick={toggleMute}
          disabled={!canControl}
          aria-label={state.muted ? 'Unmute map soundtrack' : 'Mute map soundtrack'}
          aria-pressed={state.muted}
          data-cursor={state.muted ? 'UNMUTE' : 'MUTE'}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-cream/80 transition-colors hover:bg-amber hover:text-ink disabled:cursor-default disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-cream/80"
        >
          <SpeakerIcon muted={state.muted} />
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Map soundtrack"
          className="hud-panel fixed left-3 right-3 top-[64px] z-[80] rounded-sm border border-cream/15 p-4 text-cream shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] sm:absolute sm:bottom-full sm:left-0 sm:right-auto sm:top-auto sm:mb-2 sm:w-[286px] sm:max-w-[84vw]"
        >
          <div className="flex items-center justify-between">
            <span className="t-mono-sm text-amber/90">MAP SOUNDTRACK</span>
            <span className={cn('font-mono text-[9px] uppercase tracking-[0.14em]', accent)}>{label}</span>
          </div>

          <div className="mt-3 border-t border-cream/10 pt-3">
            <div className="t-condensed text-[15px] leading-none tracking-[0.16em] text-cream">{title}</div>
            <div className="mt-1.5 text-xs font-light tracking-wide text-cream/60">{artist}</div>
          </div>

          {!authenticated ? (
            <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-cream/45">
              Sign in to enable the map soundtrack. It plays only inside the authenticated 3D map.
            </p>
          ) : state.playback === 'unavailable' ? (
            <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-cream/45">
              No authorised audio source is configured yet. Add the licensed track to enable playback.
            </p>
          ) : state.playback === 'error' ? (
            <>
              <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-cream/45">
                The soundtrack could not load. Check the connection and try again.
              </p>
              <button
                type="button"
                onClick={play}
                data-cursor="RETRY"
                className="mt-3 h-9 w-full rounded-sm border border-amber/60 font-condensed text-[11px] font-medium uppercase tracking-[0.18em] text-amber transition-colors hover:bg-amber hover:text-ink"
              >
                Try again
              </button>
            </>
          ) : blocked ? (
            <>
              <button
                type="button"
                onClick={play}
                data-cursor="ENABLE SOUNDTRACK"
                className="mt-3 h-9 w-full rounded-sm bg-amber font-condensed text-[11px] font-medium uppercase tracking-[0.18em] text-ink transition-colors hover:bg-gold"
              >
                Enable Soundtrack
              </button>
              <p className="mt-2 font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-cream/45">
                Your browser needs a tap before audio can start.
              </p>
            </>
          ) : state.playback === 'playing' || state.playback === 'paused' ? (
            <>
              <div className="mt-4 flex gap-1.5" role="group" aria-label="Soundtrack playback">
                <button
                  type="button"
                  onClick={() => (playing ? pause() : play())}
                  data-cursor={playing ? 'PAUSE' : 'RESUME'}
                  className="flex h-9 flex-1 items-center justify-center gap-2 rounded-sm border border-cream/20 font-condensed text-[11px] font-medium uppercase tracking-[0.18em] text-cream/85 transition-colors hover:border-amber/70 hover:text-amber"
                >
                  <PlayIcon paused={!playing} />
                  {playing ? 'Pause' : 'Resume'}
                </button>
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-pressed={state.muted}
                  data-cursor={state.muted ? 'UNMUTE' : 'MUTE'}
                  className={cn(
                    'flex h-9 flex-1 items-center justify-center gap-2 rounded-sm border font-condensed text-[11px] font-medium uppercase tracking-[0.18em] transition-colors',
                    state.muted
                      ? 'border-amber bg-amber/15 text-amber'
                      : 'border-cream/20 text-cream/85 hover:border-amber/70 hover:text-amber',
                  )}
                >
                  <SpeakerIcon muted={state.muted} />
                  {state.muted ? 'Unmute' : 'Mute'}
                </button>
              </div>

              <div className="mt-4">
                <div className="flex items-baseline justify-between">
                  <span className="t-mono-sm text-cream/60">VOLUME</span>
                  <span className="font-mono text-[10px] tracking-[0.12em] text-cream/70">{Math.round(state.volume * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={state.volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Soundtrack volume"
                  className="env-slider mt-2 w-full"
                />
              </div>
            </>
          ) : (
            <p className="mt-3 flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-cream/45" role="status">
              <span className="st-bars" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </span>
              Loading the soundtrack…
            </p>
          )}
        </div>
      )}
    </div>
  );
}
