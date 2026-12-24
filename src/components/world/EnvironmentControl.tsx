import { useEffect, useRef, useState } from 'react';
import { clockLabel, PHASE_LABEL, type DayPhase, type EnvMode } from '../../engine/worldMap/environment';
import type { WeatherType } from '../../engine/worldMap/weather';
import { cn } from '../../lib/utils';

interface EnvironmentControlProps {
  mode: EnvMode;
  hour: number;
  phase: DayPhase;
  weather: WeatherType;
  onModeChange: (mode: EnvMode) => void;
  onHourChange: (hour: number) => void;
  onWeatherChange: (weather: WeatherType) => void;
}

/** Compact world-time and weather control that matches the existing HUD language. */
export function EnvironmentControl({ mode, hour, phase, weather, onModeChange, onHourChange, onWeatherChange }: EnvironmentControlProps) {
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

  const isNight = phase === 'night' || phase === 'blue-hour';

  return (
    <div ref={rootRef} className="relative max-sm:fixed max-sm:right-3 max-sm:top-[204px] max-sm:z-40" data-env-control>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Environment controls, ${PHASE_LABEL[phase].toLowerCase()}, ${clockLabel(hour)}, ${mode === 'auto' ? 'automatic' : 'manual'}`}
        data-cursor="WORLD TIME"
        className="flex items-center gap-2 rounded-full border border-cream/15 bg-[#15162e]/75 p-1.5 text-left backdrop-blur-md transition-colors hover:border-amber/70 sm:py-1 sm:pl-2.5 sm:pr-3"
      >
        <span className="grid h-8 w-8 shrink-0 place-items-center text-amber sm:h-auto sm:w-auto" aria-hidden="true">
          {isNight ? (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path d="M12.6 10.2A5.6 5.6 0 0 1 5.8 3.4 5.6 5.6 0 1 0 12.6 10.2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <circle cx="8" cy="8" r="3" stroke="currentColor" strokeWidth="1.3" />
              <path d="M8 1.2v1.7M8 13.1v1.7M1.2 8h1.7M13.1 8h1.7M3.2 3.2l1.2 1.2M11.6 11.6l1.2 1.2M12.8 3.2l-1.2 1.2M4.4 11.6l-1.2 1.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
          )}
        </span>
        <span className="hidden flex-col leading-tight sm:flex">
          <span className="t-mono-sm !tracking-[0.16em] text-cream">{PHASE_LABEL[phase]}</span>
          <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-cream/45">
            {mode === 'auto' ? 'AUTO' : 'MANUAL'} · {clockLabel(hour)}
          </span>
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="World time and weather"
          className="hud-panel fixed left-3 right-3 top-[64px] z-[80] rounded-sm border border-cream/15 p-4 text-cream shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[286px] sm:max-w-[84vw]"
        >
          <div className="flex items-center justify-between">
            <span className="t-mono-sm text-amber/90">WORLD TIME</span>
            <span className="font-mono text-[10px] tracking-[0.14em] text-cream/50">{mode === 'auto' ? 'AUTO CYCLE' : 'MANUAL'}</span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1 rounded-sm border border-cream/12 p-1" role="group" aria-label="Environment mode">
            {(['auto', 'manual'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                aria-pressed={mode === m}
                data-cursor={m === 'auto' ? 'AUTO' : 'MANUAL'}
                className={cn(
                  'h-8 rounded-sm font-condensed text-[11px] font-medium uppercase tracking-[0.18em] transition-colors',
                  mode === m ? 'bg-cream text-ink' : 'text-cream/65 hover:bg-cream/10 hover:text-cream',
                )}
              >
                {m === 'auto' ? 'Automatic' : 'Manual'}
              </button>
            ))}
          </div>

          <div className="mt-4">
            <div className="flex items-baseline justify-between">
              <span className="t-condensed text-sm tracking-[0.16em] text-cream">{PHASE_LABEL[phase]}</span>
              <span className="font-mono text-[11px] tracking-[0.12em] text-cream/70">{clockLabel(hour)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={24}
              step={0.05}
              value={Math.min(24, Math.max(0, hour))}
              onChange={(e) => onHourChange(Number(e.target.value))}
              aria-label="Time of day"
              className="env-slider mt-2 w-full"
            />
            <div className="mt-1 flex justify-between font-mono text-[8px] tracking-[0.12em] text-cream/35" aria-hidden="true">
              <span>00</span>
              <span>06</span>
              <span>12</span>
              <span>18</span>
              <span>24</span>
            </div>
          </div>

          <div className="mt-4 border-t border-cream/10 pt-3">
            <div className="t-mono-sm text-cream/60">WEATHER</div>
            <div className="mt-2 grid grid-cols-2 gap-1" role="group" aria-label="Weather">
              {(['clear', 'cloudy'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onWeatherChange(w)}
                  aria-pressed={weather === w}
                  data-cursor={w.toUpperCase()}
                  className={cn(
                    'h-8 rounded-sm border font-condensed text-[11px] font-medium uppercase tracking-[0.18em] transition-colors',
                    weather === w
                      ? 'border-amber bg-amber/15 text-amber'
                      : 'border-cream/12 text-cream/65 hover:border-cream/30 hover:text-cream',
                  )}
                >
                  {w === 'clear' ? 'Clear' : 'Cloudy'}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-3 font-mono text-[9px] uppercase leading-relaxed tracking-[0.12em] text-cream/40">
            {mode === 'auto' ? 'The city follows a slow 24h cycle. Drag the slider to take control.' : 'Manual time. Choose Automatic to resume the cycle.'}
          </p>
        </div>
      )}
    </div>
  );
}
