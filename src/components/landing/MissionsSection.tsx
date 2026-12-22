import { useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MISSIONS, type Mission, type MissionId } from '../../data/events';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { usePrefersReducedMotion } from '../../hooks/useEnvironment';
import { RevealImage } from '../ui/RevealImage';
import { Magnetic } from '../ui/Magnetic';
import { cn } from '../../lib/utils';

gsap.registerPlugin(ScrollTrigger);

/**
 * Each destination gets its own editorial composition while sharing one grid:
 * alternating image side, image scale, crop and vertical offset. No two cards
 * read the same, but the heading, copy and action stay in one system.
 */
interface PanelVariant {
  /** Image column sits on the left on desktop. */
  imageFirst: boolean;
  /** Width of the text column; the image takes the rest of the row. */
  textBasis: string;
  imagePad: string;
  imageShift: string;
  aspect: string;
  numeralSide: 'left' | 'right';
}

const VARIANTS: Record<MissionId, PanelVariant> = {
  workshops: {
    imageFirst: false,
    textBasis: 'lg:basis-[38%]',
    imagePad: 'lg:pt-16',
    imageShift: 'lg:translate-y-2',
    aspect: 'lg:aspect-[16/11]',
    numeralSide: 'left',
  },
  speakers: {
    imageFirst: true,
    textBasis: 'lg:basis-[44%]',
    imagePad: 'lg:pt-32',
    imageShift: 'lg:translate-y-6',
    aspect: 'lg:aspect-[5/4]',
    numeralSide: 'right',
  },
  hackathons: {
    imageFirst: false,
    textBasis: 'lg:basis-[35%]',
    imagePad: 'lg:pt-20',
    imageShift: 'lg:translate-y-0',
    aspect: 'lg:aspect-[16/9]',
    numeralSide: 'left',
  },
  internships: {
    imageFirst: true,
    textBasis: 'lg:basis-[42%]',
    imagePad: 'lg:pt-28',
    imageShift: 'lg:translate-y-4',
    aspect: 'lg:aspect-[3/2]',
    numeralSide: 'right',
  },
};

function MissionPanel({
  mission,
  pinned,
  onAccept,
}: {
  mission: Mission;
  pinned: boolean;
  onAccept: (m: Mission) => void;
}) {
  const v = VARIANTS[mission.id];

  return (
    <article
      className={cn(
        'mission-panel relative flex min-h-[100svh] w-full shrink-0 flex-col justify-center px-5 pb-16 pt-10 lg:px-14',
        pinned && 'lg:h-full lg:min-h-0 lg:w-screen lg:flex-row lg:items-center lg:gap-12 lg:py-0 xl:gap-16',
        pinned && v.imageFirst && 'lg:flex-row-reverse',
      )}
      aria-label={`${mission.name} — ${mission.locationLabel}`}
    >
      {/* ------- text column ------- */}
      <div
        className={cn(
          'relative z-10 w-full',
          pinned && 'lg:shrink-0 lg:pt-24',
          pinned && v.textBasis,
          pinned && (v.imageFirst ? 'lg:pr-0' : 'lg:pl-2 xl:pl-10'),
        )}
      >
        <div className="flex items-center gap-3">
          <span className="h-px w-8" style={{ background: mission.accent }} />
          <span className="t-mono" style={{ color: mission.accent }}>
            {mission.category.toUpperCase()}
          </span>
        </div>
        <h3
          className={cn(
            't-display mt-4 leading-[0.86] text-cream',
            pinned
              ? 'text-[clamp(2.7rem,9.5vw,4.6rem)] lg:text-[clamp(3rem,4.9vw,5.6rem)]'
              : 'text-[clamp(2.7rem,9.5vw,4.6rem)]',
          )}
        >
          {mission.name.split(' ').map((word, i) => (
            <span key={i} className="block">
              {word}
            </span>
          ))}
        </h3>
        <p className="t-tagline mt-4 text-lg text-peach md:text-xl">{mission.tagline}</p>
        <p className="t-body mt-4 max-w-md text-cream/75">{mission.description}</p>

        <ul className="mt-5 max-w-md space-y-1.5 border-l border-cream/15 pl-4">
          {mission.objectives.map((o) => (
            <li key={o} className="flex items-start gap-2.5 text-sm leading-relaxed text-cream/70">
              <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rotate-45" style={{ background: mission.accent }} aria-hidden="true" />
              {o}
            </li>
          ))}
        </ul>

        <div className="mt-7 flex flex-wrap items-center gap-5">
          <Magnetic>
            <button type="button" onClick={() => onAccept(mission)} className="btn-primary" data-cursor="REGISTER">
              {mission.ctaLabel}
              <svg width="15" height="12" viewBox="0 0 15 12" fill="none" aria-hidden="true">
                <path d="M1 6h12M9 1.5 13.5 6 9 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </Magnetic>
          <span className="t-condensed text-xs tracking-[0.18em] text-cream/55">{mission.locationLabel}</span>
        </div>
      </div>

      {/* ------- image column ------- */}
      <div
        className={cn(
          'relative mt-10 w-full lg:mt-0',
          pinned && 'lg:min-w-0 lg:flex-1 lg:w-auto',
          pinned && v.imagePad,
          pinned && v.imageShift,
        )}
      >
        <div className="group relative">
          <span
            className={cn(
              't-numeral pointer-events-none absolute right-4 top-3 z-20 text-[clamp(3.6rem,15vw,6rem)]',
              pinned && 'lg:top-[-2.6rem] lg:text-[clamp(4.2rem,8.6vw,7.6rem)]',
              pinned && (v.numeralSide === 'left' ? 'lg:left-[-2rem] lg:right-auto' : 'lg:left-auto lg:right-[-1.25rem]'),
            )}
            aria-hidden="true"
          >
            {mission.number}
          </span>
          <RevealImage
            src={mission.image}
            alt={`${mission.locationLabel} — artwork for ${mission.name}`}
            className={cn('aspect-[4/3] w-full border border-cream/10', pinned && v.aspect)}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-4 p-4 md:p-6">
            <div className="t-condensed text-lg tracking-[0.14em] text-cream md:text-xl">{mission.locationLabel}</div>
            <div className="t-mono-sm hidden text-cream/60 transition-colors duration-300 group-hover:text-cream md:block">
              {mission.date}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** FOUR WAYS IN. Horizontal scroll-pinned panels on desktop, vertical on mobile, stacked with reduced motion. */
export function MissionsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { play } = useSound();
  const reducedMotion = usePrefersReducedMotion();
  const pinned = !reducedMotion;

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    const mm = gsap.matchMedia();
    // Desktop with motion allowed: pin the section and scrub the track sideways.
    mm.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: 'top top',
          end: () => `+=${distance() + window.innerHeight * 0.35}`,
          pin: true,
          scrub: 0.8,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress})`;
          },
        },
      });
      return () => {
        tween.scrollTrigger?.kill();
        tween.kill();
        gsap.set(track, { clearProps: 'transform' });
      };
    });

    // Mobile / stacked: quiet vertical panel reveals.
    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      const panels = gsap.utils.toArray<HTMLElement>('.mission-panel', track);
      panels.forEach((panel) => {
        gsap.from(panel.querySelectorAll('h3, p, ul, .btn-primary, .reveal-media'), {
          opacity: 0,
          y: 26,
          duration: 0.85,
          stagger: 0.07,
          ease: 'power3.out',
          scrollTrigger: { trigger: panel, start: 'top 72%', toggleActions: 'play none none reverse' },
        });
      });
    });

    return () => mm.revert();
  }, []);

  const handleAccept = (m: Mission) => {
    play('select');
    const dest = `/world?mission=${m.id}`;
    if (user) navigate(dest);
    else navigate(`/access?next=${encodeURIComponent(dest)}`);
  };

  return (
    <section
      id="missions"
      ref={sectionRef}
      className={cn(
        'relative bg-gradient-to-b from-ink via-ink/95 to-ink',
        pinned && 'lg:h-[100svh] lg:overflow-hidden',
      )}
      aria-label="Event destinations"
    >
      <div className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(ellipse_at_15%_0%,rgba(247,102,133,0.16),transparent_55%)] lg:block" />

      {/* desktop pinned header */}
      {pinned && (
        <div
          className="pointer-events-none absolute left-14 top-[88px] z-30 hidden lg:block"
          style={{ textShadow: '0 2px 18px rgba(12,13,27,0.65)' }}
        >
          <div className="t-wordmark text-5xl text-cream">FOUR WAYS IN.</div>
          <div className="t-condensed mt-3 text-xs tracking-[0.24em] text-cream/65">PICK A DESTINATION. THE CITY DOES THE REST.</div>
        </div>
      )}

      {/* mobile / stacked header */}
      <div className={cn('relative z-10 px-5 pt-28', pinned && 'lg:hidden')}>
        <h2 className="t-wordmark text-[clamp(2.8rem,13vw,5rem)] text-cream">FOUR WAYS IN.</h2>
        <div className="t-condensed mt-3 text-xs tracking-[0.24em] text-cream/65">PICK A DESTINATION. THE CITY DOES THE REST.</div>
        <p className="t-body mt-4 max-w-md text-cream/70">
          Four event categories. Four places in the city. Pick the one that fits you.
        </p>
      </div>

      <div
        ref={trackRef}
        className={cn('relative z-10 flex flex-col', pinned && 'lg:h-full lg:w-max lg:flex-row')}
      >
        {MISSIONS.map((m) => (
          <MissionPanel key={m.id} mission={m} pinned={pinned} onAccept={handleAccept} />
        ))}
      </div>

      {/* desktop progress bar only */}
      {pinned && (
        <div className="pointer-events-none absolute inset-x-14 bottom-8 z-30 hidden lg:block">
          <div className="relative h-px w-full bg-cream/15">
            <div ref={barRef} className="absolute inset-0 origin-left bg-gradient-to-r from-amber via-coral to-orchid" style={{ transform: 'scaleX(0)' }} />
          </div>
        </div>
      )}
    </section>
  );
}
