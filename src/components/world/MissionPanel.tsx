import { useEffect, useRef, useState } from 'react';
import { SAMPLE_DATA_NOTICE, type Mission } from '../../data/events';
import { cn } from '../../lib/utils';
import { RevealImage } from '../ui/RevealImage';
import { Magnetic } from '../ui/Magnetic';

interface MissionPanelProps {
  mission: Mission | null;
  accepted: boolean;
  isGuest: boolean;
  onClose: () => void;
  onExplore: (m: Mission) => void;
  onRegister: (m: Mission) => void;
}

/** Closed state is kept mounted for smooth slide transitions. */
export function MissionPanel({ mission, accepted, isGuest, onClose, onExplore, onRegister }: MissionPanelProps) {
  const [shown, setShown] = useState<Mission | null>(mission);
  const panelRef = useRef<HTMLElement>(null);

  // Keep showing the last mission while the panel slides out.
  useEffect(() => {
    if (mission) setShown(mission);
  }, [mission]);

  const m = mission ?? shown;
  const open = !!mission;

  // A closed off-screen panel must not keep keyboard-focusable controls.
  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = !open;
  }, [open]);

  return (
    <aside
      ref={panelRef}
      aria-label="Mission briefing"
      aria-hidden={!open}
      className={cn(
        'hud-panel fixed z-40 flex flex-col overflow-hidden transition-transform duration-700 ease-cinema',
        'inset-x-0 bottom-0 max-h-[62svh] rounded-t-xl border-t border-cream/12',
        'lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-0 lg:h-full lg:max-h-none lg:w-[440px] lg:rounded-none lg:border-l lg:border-t-0',
        open ? 'translate-y-0 lg:translate-x-0' : 'translate-y-[105%] lg:translate-x-[105%] lg:translate-y-0',
      )}
    >
      {m && (
        <>
          {/* ---------- header image ---------- */}
          <div className="relative h-[21svh] min-h-[118px] max-h-[170px] shrink-0 overflow-hidden lg:h-[208px] lg:max-h-none lg:min-h-0">
            <RevealImage
              key={m.id}
              src={m.image}
              alt={`${m.locationLabel} — ${m.name}`}
              className="absolute inset-0 h-full w-full"
              eager
              reveal={false}
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#15162e] via-[#15162e]/30 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-ink/70 to-transparent" />

            <span className="t-numeral pointer-events-none absolute left-5 top-3 text-[clamp(2.2rem,7vw,3.4rem)]" aria-hidden="true">
              {m.number}
            </span>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close mission briefing"
              data-cursor="CLOSE"
              className="absolute right-4 top-3.5 grid h-9 w-9 place-items-center rounded-full border border-cream/25 bg-ink/60 text-cream/85 backdrop-blur-md transition-colors hover:border-amber hover:text-amber"
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>

            <div className="absolute inset-x-4 bottom-3">
              <div className="t-condensed text-base tracking-[0.16em] text-cream lg:inset-x-5 lg:bottom-4 lg:text-lg">{m.locationLabel}</div>
            </div>
          </div>

          {/* ---------- body ---------- */}
          <div key={m.id} className="briefing-scroll thin-scrollbar flex-1 overflow-y-auto overscroll-contain px-4 pb-4 pt-3.5 lg:px-6 lg:pb-6" style={{ animation: 'brief-in .5s cubic-bezier(0.16,1,0.3,1)' }}>
            <div className="t-mono-sm" style={{ color: m.accent }}>
              {m.category.toUpperCase()}
            </div>
            <h2 className="t-display mt-1.5 text-[clamp(2rem,7vw,3.1rem)] leading-[0.88] text-cream">{m.name}</h2>
            <p className="t-tagline mt-2 text-sm text-peach lg:text-base">{m.tagline}</p>
            <p className="t-body mt-2.5 text-[0.88rem] leading-relaxed text-cream/75 lg:text-[0.95rem]">{m.description}</p>

            {/* highlights */}
            <div className="mt-4">
              <div className="t-mono-sm text-cream/45">HIGHLIGHTS</div>
              <ul className="mt-2 space-y-1.5">
                {m.objectives.map((o) => (
                  <li key={o} className="flex items-start gap-2.5 text-sm leading-relaxed text-cream/85">
                    <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rotate-45" style={{ background: m.accent }} />
                    {o}
                  </li>
                ))}
              </ul>
            </div>

            {/* details */}
            <div className="mt-4 border-t border-cream/10">
              {(
                [
                  ['DATE', m.date],
                  ['TIME', m.time],
                  ['VENUE', m.venue],
                  ['ELIGIBILITY', m.eligibility],
                  ['TEAM', m.teamSize],
                  ['INTAKE', m.seats],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 border-b border-cream/10 py-2 lg:py-2.5">
                  <span className="t-mono-sm w-24 shrink-0 pt-0.5 text-cream/45">{label}</span>
                  <span className="text-right text-sm leading-relaxed text-cream/90">{value}</span>
                </div>
              ))}
            </div>

            <p className="t-mono-sm mt-3.5 border-l-2 border-amber/70 bg-amber/10 px-3 py-2 leading-relaxed text-amber/90 lg:py-2.5">
              {SAMPLE_DATA_NOTICE}
            </p>
          </div>

          {/* ---------- actions ---------- */}
          <div className="shrink-0 border-t border-cream/12 bg-[#0c0d1b]/90 px-4 py-3 backdrop-blur-md lg:px-6 lg:py-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onExplore(m)}
                className="btn-ghost flex-1 justify-center !py-3 lg:!py-3.5"
                data-cursor="DESTINATION"
              >
                VIEW DESTINATION
              </button>
              <Magnetic className="flex-1" strength={0.18}>
                <button
                  type="button"
                  onClick={() => onRegister(m)}
                  data-cursor={accepted ? 'WITHDRAW' : 'REGISTER'}
                  className="btn-primary w-full justify-center !px-4 !py-3 !text-[0.72rem] lg:!py-3.5"
                  style={
                    accepted
                      ? { background: 'transparent', color: m.accent, borderColor: `${m.accent}99`, boxShadow: 'none' }
                      : undefined
                  }
                >
                  {accepted ? (
                    <>✓ MARKED — WITHDRAW</>
                  ) : (
                    <>
                      {m.ctaLabel}
                      <svg width="14" height="11" viewBox="0 0 15 12" fill="none" aria-hidden="true">
                        <path d="M1 6h12M9 1.5 13.5 6 9 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </>
                  )}
                </button>
              </Magnetic>
            </div>
            <p className="t-mono-sm mt-2.5 text-center text-cream/40">
              {isGuest
                ? 'GUEST VIEW · SIGN IN TO SAVE THIS EVENT'
                : accepted
                  ? 'SAVED TO YOUR DEMO PROFILE — THIS BROWSER ONLY'
                  : 'DEMO REGISTRATION · SAVED IN THIS BROWSER ONLY'}
            </p>
          </div>
        </>
      )}
      <style>{`@keyframes brief-in { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </aside>
  );
}
