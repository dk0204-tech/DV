import { useCallback, useRef } from 'react';
import type { Mission } from '../../data/events';
import { RevealImage } from '../ui/RevealImage';
import { Magnetic } from '../ui/Magnetic';
import { useFocusTrap } from '../../hooks/useFocusTrap';

interface ExploreModalProps {
  mission: Mission | null;
  accepted: boolean;
  onClose: () => void;
  onRegister: (m: Mission) => void;
}

/** Full-screen destination preview opened from the briefing's VIEW DESTINATION action. */
export function ExploreModal({ mission, accepted, onClose, onRegister }: ExploreModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const handleClose = useCallback(() => onClose(), [onClose]);
  useFocusTrap(!!mission, dialogRef, closeRef, handleClose);

  if (!mission) return null;
  const m = mission;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 md:p-8" role="dialog" aria-modal="true" aria-labelledby="explore-title">
      <button
        type="button"
        aria-label="Close destination preview"
        onClick={onClose}
        tabIndex={-1}
        className="absolute inset-0 bg-ink/85 backdrop-blur-md"
        style={{ animation: 'fade-in .4s ease both' }}
      />

      <div
        ref={dialogRef}
        tabIndex={-1}
        className="relative z-10 flex max-h-[94svh] w-full max-w-5xl flex-col overflow-hidden rounded-sm border border-cream/12 bg-[#12132a] shadow-[0_60px_140px_-40px_rgba(0,0,0,0.9)] focus:outline-none"
        style={{ animation: 'explore-in .65s cubic-bezier(0.16,1,0.3,1) both' }}
      >
        <div className="relative aspect-[16/10] max-h-[56svh] w-full shrink-0 overflow-hidden md:aspect-[16/8]">
          <RevealImage key={m.id} src={m.image} alt={`${m.locationLabel} — ${m.name}`} className="absolute inset-0 h-full w-full" reveal={false} />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#12132a] via-[#12132a]/25 to-[#12132a]/40" />

          <span className="t-numeral pointer-events-none absolute left-5 top-3 text-[clamp(3rem,8vw,5.5rem)] md:left-8" aria-hidden="true">
            {m.number}
          </span>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close destination preview"
            data-cursor="CLOSE"
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-cream/30 bg-ink/60 text-cream backdrop-blur-md transition-colors hover:border-amber hover:text-amber"
          >
            <svg width="13" height="13" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>

          <div className="absolute inset-x-5 bottom-4 md:inset-x-8 md:bottom-6">
            <div className="min-w-0">
              <div className="t-mono-sm" style={{ color: m.accent }}>
                {m.category.toUpperCase()} · {m.district}
              </div>
              <h2 id="explore-title" className="t-display mt-1 text-[clamp(2.4rem,7vw,5.4rem)] leading-[0.86] text-cream drop-cap-shadow">
                {m.name}
              </h2>
              <p className="t-tagline mt-1.5 text-base text-peach md:text-lg">{m.tagline}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-5 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-8 md:py-6">
          <div className="min-w-0">
            <div className="t-condensed text-lg tracking-[0.16em] text-cream">{m.locationLabel}</div>
            <p className="t-body mt-2 max-w-xl text-cream/70">{m.description}</p>
            <p className="t-mono-sm mt-3 text-cream/45">{m.date} · {m.venue}</p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <button type="button" onClick={onClose} className="btn-ghost justify-center !py-3.5" data-cursor="BACK">
              ← BACK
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
