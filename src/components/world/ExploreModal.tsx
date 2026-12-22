import { useEffect } from 'react';
import type { Mission } from '../../data/events';
import { ShaderImage } from '../ui/ShaderImage';
import { Magnetic } from '../ui/Magnetic';

interface ExploreModalProps {
  mission: Mission | null;
  accepted: boolean;
  onClose: () => void;
  onRegister: (m: Mission) => void;
}

/** Full-screen destination preview opened from the briefing's EXPLORE AREA action. */
export function ExploreModal({ mission, accepted, onClose, onRegister }: ExploreModalProps) {
  useEffect(() => {
    if (!mission) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mission, onClose]);

  if (!mission) return null;
  const m = mission;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 md:p-8" role="dialog" aria-modal="true" aria-label={`${m.name} destination preview`}>
      <button
        type="button"
        aria-label="Close destination preview"
        onClick={onClose}
        className="absolute inset-0 bg-ink/85 backdrop-blur-md"
        style={{ animation: 'fade-in .4s ease both' }}
      />

      <div
        className="relative z-10 flex max-h-[94svh] w-full max-w-5xl flex-col overflow-hidden border border-cream/12 bg-[#080b16] shadow-[0_60px_140px_-40px_rgba(0,0,0,0.9)]"
        style={{ animation: 'explore-in .65s cubic-bezier(0.16,1,0.3,1) both' }}
      >
        <div className="relative aspect-[16/10] max-h-[56svh] w-full shrink-0 overflow-hidden md:aspect-[16/8]">
          <ShaderImage key={m.id} src={m.image} alt={`${m.locationLabel} — ${m.name}`} className="absolute inset-0 h-full w-full" reveal intensity={1.25} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#080b16] via-[#080b16]/25 to-[#080b16]/40" />

          <div className="absolute left-5 top-5 flex flex-wrap items-center gap-2">
            <span className="t-mono-sm border px-2.5 py-1.5" style={{ borderColor: `${m.accent}88`, color: m.accent, background: 'rgba(8,11,22,0.6)' }}>
              DESTINATION · {m.code}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close destination preview"
            data-cursor="CLOSE"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-cream/30 bg-ink/60 text-cream backdrop-blur-md transition-colors hover:border-coral hover:text-coral"
          >
            <svg width="13" height="13" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <div className="absolute inset-x-5 bottom-4 flex items-end justify-between gap-4 md:inset-x-8 md:bottom-6">
            <div className="min-w-0">
              <div className="t-mono-sm" style={{ color: m.accent }}>
                DESTINATION {m.number} — {m.district}
              </div>
              <h2 className="t-display mt-1 text-[clamp(2.4rem,7vw,5.4rem)] leading-[0.86] text-cream drop-cap-shadow">{m.name}</h2>
              <p className="t-tagline mt-1.5 text-base text-peach md:text-lg">{m.tagline}</p>
            </div>
            <span className="hidden shrink-0 font-display text-[clamp(4rem,9vw,7rem)] leading-none text-cream/15 md:block" aria-hidden="true">
              {m.number}
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-5 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-8 md:py-6">
          <div className="min-w-0">
            <div className="t-mono-sm text-cream/50">LOCATION</div>
            <div className="t-condensed mt-1 text-lg tracking-[0.16em] text-cream">{m.locationLabel}</div>
            <p className="t-body mt-2 max-w-xl text-cream/70">{m.description}</p>
            <p className="t-mono-sm mt-3 text-amber/80">SAMPLE DATA · {m.date.toUpperCase()} · {m.venue.toUpperCase()}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <button type="button" onClick={onClose} className="btn-ghost justify-center !py-3.5" data-cursor="BACK">
              ← BACK TO BRIEFING
            </button>
            <Magnetic strength={0.2}>
              <button
                type="button"
                onClick={() => onRegister(m)}
                className="btn-primary !py-3.5"
                data-cursor={accepted ? 'WITHDRAW' : 'REGISTER'}
                style={
                  accepted
                    ? { background: 'transparent', color: m.accent, borderColor: `${m.accent}99`, boxShadow: 'none' }
                    : undefined
                }
              >
                {accepted ? '✓ MARKED — WITHDRAW' : m.ctaLabel}
              </button>
            </Magnetic>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
        @keyframes explore-in { from { opacity: 0; transform: translateY(36px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
      `}</style>
    </div>
  );
}
