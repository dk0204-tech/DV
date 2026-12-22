import { useLayoutEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MISSIONS, type Mission } from '../../data/events';
import { useAuth } from '../../context/AuthContext';
import { useSound } from '../../context/SoundContext';
import { ShaderImage } from '../ui/ShaderImage';
import { Magnetic } from '../ui/Magnetic';
import { cn } from '../../lib/utils';

gsap.registerPlugin(ScrollTrigger);

function MissionPanel({
  mission,
  onAccept,
}: {
  mission: Mission;
  onAccept: (m: Mission) => void;
}) {
  return (
    <article
      className="mission-panel relative flex min-h-[100svh] w-full shrink-0 flex-col justify-center px-5 pb-16 pt-10 lg:h-full lg:min-h-0 lg:w-screen lg:flex-row lg:items-center lg:gap-12 lg:px-14 lg:py-0 lg:pl-14 xl:gap-16"
      aria-label={`Mission ${mission.number} — ${mission.name}`}
    >
      {/* ------- text column ------- */}
      <div className="relative z-10 w-full lg:w-[40%] lg:shrink-0 lg:pt-28 xl:pl-10">
        <div className="flex items-center gap-3">
          <span className="h-px w-8" style={{ background: mission.accent }} />
          <span className="t-mono" style={{ color: mission.accent }}>
DESTINATION {mission.number} — {mission.district}
          </span>
        </div>
        <h3
          className={cn(
            't-display mt-4 text-[clamp(2.7rem,9.5vw,4.6rem)] leading-[0.86] text-cream lg:text-[clamp(3rem,4.9vw,5.6rem)]',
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

        <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
          <span className="t-mono-sm border border-cream/20 px-2.5 py-1.5 text-cream/55">SAMPLE BRIEFING</span>
          <span className="t-mono-sm text-cream/55">
            {mission.category.toUpperCase()} · {mission.locationLabel.toUpperCase()}
          </span>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-5">
          <Magnetic>
            <button
              type="button"
              onClick={() => onAccept(mission)}
              className="btn-primary"
              data-cursor="REGISTER"
            >
              {mission.ctaLabel}
              <svg width="15" height="12" viewBox="0 0 15 12" fill="none" aria-hidden="true">
                <path d="M1 6h12M9 1.5 13.5 6 9 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </Magnetic>
          <span className="t-mono-sm text-cream/45">DETAILS IN THE WORLD GRID</span>
        </div>
      </div>

      {/* ------- image column ------- */}
      <div className="relative mt-10 w-full lg:mt-0 lg:w-[60%] lg:pt-16">
        <div className="relative">
          <span
            className="t-numeral pointer-events-none absolute right-4 top-3 z-20 text-[clamp(3.6rem,15vw,6rem)] lg:left-auto lg:right-auto lg:-left-6 lg:-top-12 lg:text-[clamp(4.5rem,11vw,9rem)]"
            aria-hidden="true"
          >
            {mission.number}
          </span>
          <ShaderImage
            src={mission.image}
            alt={`${mission.locationLabel} — artwork for ${mission.name}`}
            className="aspect-[4/3] w-full border border-cream/10 lg:aspect-[16/11]"
            intensity={1}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-4 p-4 md:p-6">
            <div>
              <div className="t-mono-sm text-cream/60">DESTINATION {mission.number} / 04</div>
              <div className="t-condensed mt-1 text-lg text-cream md:text-xl">{mission.locationLabel}</div>
            </div>
            <div
              className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border sm:flex"
              style={{ borderColor: `${mission.accent}99`, color: mission.accent }}
              aria-hidden="true"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <circle cx="8" cy="8" r="4" stroke="currentColor" strokeWidth="1.4" />
                <path d="M8 0.5v3M8 12.5v3M0.5 8h3M12.5 8h3" stroke="currentColor" strokeWidth="1.4" />
              </svg>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** SCENE 04 — THE MISSIONS. Horizontal scroll-pinned storytelling on desktop, vertical on mobile. */
export function MissionsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { play } = useSound();

  useLayoutEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;

    const mm = gsap.matchMedia();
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

    // mobile: vertical panel reveals
    mm.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
      const panels = gsap.utils.toArray<HTMLElement>('.mission-panel', track);
      panels.forEach((panel) => {
        gsap.from(panel.querySelectorAll('h3, p, .btn-primary, .mission-panel > div'), {
          opacity: 0,
          y: 30,
          duration: 0.9,
          stagger: 0.08,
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
      className="relative bg-gradient-to-b from-ink via-ink/95 to-ink lg:h-[100svh] lg:overflow-hidden"
      aria-label="Scene 06 — The Missions"
    >
      <div className="pointer-events-none absolute inset-0 hidden bg-[radial-gradient(ellipse_at_15%_0%,rgba(255,106,85,0.16),transparent_55%)] lg:block" />

      {/* desktop pinned header */}
      <div className="pointer-events-none absolute left-14 top-[88px] z-20 hidden lg:block">
        <div className="t-mono text-peach">SCENE 06 — THE MISSIONS</div>
        <div className="t-wordmark mt-1 text-5xl text-cream">FOUR WAYS IN.</div>
        <div className="t-condensed mt-2 text-xs tracking-[0.28em] text-cream/70">CHOOSE A DESTINATION</div>
      </div>

      {/* mobile / tablet header */}
      <div className="relative z-10 px-5 pt-28 lg:hidden">
        <div className="flex items-center gap-3">
          <span className="h-px w-8 bg-coral" />
          <span className="t-mono text-peach">SCENE 06 — THE MISSIONS</span>
        </div>
        <h2 className="t-wordmark mt-3 text-[clamp(2.8rem,13vw,5rem)] text-cream">FOUR WAYS IN.</h2>
        <div className="t-condensed mt-3 text-xs tracking-[0.28em] text-cream/70">CHOOSE A DESTINATION</div>
        <p className="t-body mt-4 max-w-md text-cream/70">
          Four event categories. Four places in the city. Pick the one that fits you.
        </p>
      </div>

      <div ref={trackRef} className="relative z-10 flex flex-col lg:h-full lg:w-max lg:flex-row">
        {MISSIONS.map((m) => (
          <MissionPanel key={m.id} mission={m} onAccept={handleAccept} />
        ))}
      </div>

      {/* desktop progress + hint */}
      <div className="pointer-events-none absolute inset-x-14 bottom-8 z-20 hidden items-center gap-5 lg:flex">
        <span className="t-mono-sm text-cream/45">SCROLL TO ADVANCE</span>
        <div className="relative h-px flex-1 bg-cream/15">
          <div ref={barRef} className="absolute inset-0 origin-left bg-gradient-to-r from-coral to-gold" style={{ transform: 'scaleX(0)' }} />
        </div>
        <span className="t-mono-sm text-cream/45">04 OPERATIONS</span>
      </div>
    </section>
  );
}
