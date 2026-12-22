import { Link } from 'react-router-dom';
import { Magnetic } from '../ui/Magnetic';
import { cn } from '../../lib/utils';

interface HeroOverlayProps {
  onBegin: () => void;
  concealed: boolean;
}

/**
 * Scene 01 — Arrival. A cinematic GTA VI-style hero: the 3D city stays visible,
 * with a heavy stacked wordmark, a separate gradient monogram and clear actions.
 */
export function HeroOverlay({ onBegin, concealed }: HeroOverlayProps) {
  return (
    <div className={cn('relative h-full w-full overflow-hidden', concealed && 'invisible')}>
      {/* legibility gradients, kept light so the city stays visible */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/70" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[60%] bg-gradient-to-t from-ink/90 via-ink/35 to-transparent" />

      <div className="absolute inset-x-0 bottom-[7svh] px-5 md:bottom-[7svh] md:px-9 lg:px-12">
        <div className="hero-kicker mb-9 flex items-center gap-3 md:mb-12">
          <span className="h-px w-8 bg-magenta" />
          <span className="t-eyebrow text-cream/85">THE DATA ANALYTICS CLUB · MIT MANIPAL</span>
        </div>

        {/* GTA VI-style wordmark + separate gradient monogram */}
        <div className="flex items-end gap-[1.8vw]">
          <h1 aria-label="DATAVISTA" className="min-w-0">
            <span className="block overflow-hidden pb-[0.02em]">
              <span className="hero-line t-wordmark block text-[clamp(4rem,15vw,15rem)]" aria-hidden="true">
                DATA
              </span>
            </span>
            <span className="block overflow-hidden pb-[0.02em]">
              <span
                className="hero-line t-wordmark block text-[clamp(4rem,15vw,15rem)]"
                style={{ color: '#ffd9b0' }}
                aria-hidden="true"
              >
                VISTA
              </span>
            </span>
          </h1>
          <span
            className="hero-dv t-numeral block shrink-0 translate-y-[0.03em] text-[clamp(4.6rem,16.5vw,17rem)]"
            aria-hidden="true"
            style={{ transform: 'rotate(-4deg)' }}
          >
            DV
          </span>
        </div>

        <div className="hero-rule mt-3 h-px w-full origin-left bg-gradient-to-r from-cream/60 via-magenta/60 to-transparent md:mt-5" />

        <div className="mt-5 flex flex-col gap-6 md:mt-6 md:flex-row md:items-end md:justify-between md:gap-10">
          <div className="min-w-0">
            <p className="hero-sub t-condensed text-[11px] tracking-[0.32em] text-cream/80 md:text-xs md:tracking-[0.36em]">
              FOUR EVENT CATEGORIES · ONE COASTAL CITY · ONE CLUB
            </p>
            <p className="hero-invite t-tagline mt-2.5 text-[14px] tracking-[0.2em] text-cream md:mt-3 md:text-xl md:tracking-[0.22em]">
              ENTER THE WORLD. <span className="text-peach">DISCOVER THE DATA.</span>
            </p>
          </div>

          <div className="hero-cta flex flex-wrap items-center gap-x-6 gap-y-4">
            <Magnetic>
              <button type="button" onClick={onBegin} className="btn-primary" data-cursor="EXPLORE">
                ENTER DATA VISTA
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M7 1v11M2.5 7.5 7 12l4.5-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </Magnetic>
            <Link
              to="/world"
              className="t-mono text-cream/75 underline decoration-cream/25 underline-offset-[6px] transition-colors hover:text-cream"
              data-cursor="WORLD MAP"
            >
              WORLD MAP →
            </Link>
          </div>
        </div>
      </div>

      {/* scroll cue */}
      <div className="hero-scroll pointer-events-none absolute bottom-[calc(2svh+12px)] right-6 hidden flex-col items-center gap-3 md:flex">
        <span className="t-mono-sm [writing-mode:vertical-rl] text-cream/60">SCROLL TO EXPLORE</span>
        <span className="relative h-14 w-px overflow-hidden bg-cream/20">
          <span className="absolute inset-x-0 top-0 h-1/2 animate-[cue-drop_1.9s_cubic-bezier(0.65,0,0.35,1)_infinite] bg-magenta" />
        </span>
        <style>{`@keyframes cue-drop { 0% { transform: translateY(-110%); } 60%, 100% { transform: translateY(220%); } }`}</style>
      </div>
    </div>
  );
}
