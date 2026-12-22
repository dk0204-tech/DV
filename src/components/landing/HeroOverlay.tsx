import { Link } from 'react-router-dom';
import { Magnetic } from '../ui/Magnetic';
import { cn } from '../../lib/utils';

interface HeroOverlayProps {
  onBegin: () => void;
  concealed: boolean;
}

/**
 * Scene 01 — Arrival. The real-time city stays visible behind a GTA VI-style
 * hero lockup: stacked cream wordmark, sunset-gradient DV monogram, one line of copy.
 */
export function HeroOverlay({ onBegin, concealed }: HeroOverlayProps) {
  return (
    <div className={cn('relative h-full w-full overflow-hidden', concealed && 'invisible')}>
      {/* legibility gradients, kept light so the highway and city stay visible */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[20%] bg-gradient-to-b from-ink/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-ink via-ink/30 via-35% to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 left-0 w-[48%] bg-gradient-to-r from-ink/38 via-ink/5 to-transparent" />

      <div className="absolute inset-x-0 bottom-[6svh] px-5 md:bottom-[7svh] md:px-9 lg:px-14">
        <div className="hero-kicker mb-5 flex items-center gap-3 md:mb-6">
          <span className="h-px w-8 bg-amber" />
          <span
            className="t-eyebrow text-[0.6rem] tracking-[0.18em] text-cream sm:text-[0.7rem] sm:tracking-[0.3em]"
            style={{ textShadow: '0 1px 12px rgba(12,13,27,0.9), 0 0 2px rgba(12,13,27,0.85)' }}
          >
            THE DATA ANALYTICS CLUB · MIT MANIPAL
          </span>
        </div>

        {/* GTA VI-style lockup: cream DATA / VISTA with a sunset-gradient DV */}
        <div className="flex items-end gap-[1.2vw]">
          <h1 aria-label="DATAVISTA" className="min-w-0">
            <span className="block overflow-hidden pb-[0.02em]">
              <span className="hero-line t-wordmark block text-[clamp(3.3rem,12vw,11.5rem)]" aria-hidden="true">
                DATA
              </span>
            </span>
            <span className="block overflow-hidden pb-[0.02em]">
              <span className="hero-line t-wordmark block pl-[0.06em] text-[clamp(3.3rem,12vw,11.5rem)]" aria-hidden="true">
                VISTA
              </span>
            </span>
          </h1>
          <span
            className="hero-dv t-numeral block shrink-0 translate-y-[0.02em] text-[clamp(3.7rem,13vw,12.4rem)]"
            aria-hidden="true"
            style={{ transform: 'rotate(-4deg)' }}
          >
            DV
          </span>
        </div>

        <div className="hero-rule mt-4 h-px w-full origin-left bg-gradient-to-r from-cream/60 via-amber/50 to-transparent md:mt-5" />

        <div className="mt-5 flex flex-col gap-6 md:mt-6 md:flex-row md:items-end md:justify-between md:gap-10">
          <p className="hero-invite t-tagline max-w-xl text-[15px] tracking-[0.16em] text-cream md:text-base md:tracking-[0.13em] lg:text-xl lg:tracking-[0.18em]">
            ENTER THE WORLD. <span className="t-grad">DISCOVER THE DATA.</span>
          </p>

          <div className="hero-cta flex flex-wrap items-center gap-x-6 gap-y-4">
            <Magnetic>
              <button type="button" onClick={onBegin} className="btn-primary" data-cursor="EXPLORE">
                ENTER DATAVISTA
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                  <path d="M7 1v11M2.5 7.5 7 12l4.5-4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </Magnetic>
            <Link
              to="/world"
              className="t-condensed text-xs tracking-[0.22em] text-cream/80 underline decoration-cream/25 underline-offset-[6px] transition-colors hover:text-cream"
              data-cursor="WORLD MAP"
            >
              WORLD MAP →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
