import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MISSIONS } from '../../data/events';

gsap.registerPlugin(ScrollTrigger);

function MaskWords({ text, className, wordClass }: { text: string; className?: string; wordClass: string }) {
  return (
    <span className={className}>
      {text.split(' ').map((word, i) => (
        <span key={i} className="mr-[0.2em] inline-block overflow-hidden pb-[0.07em] align-bottom">
          <span className={`inline-block will-change-transform ${wordClass}`}>{word}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * Scenes 02–05: scroll-controlled typography over the cinematic backdrop.
 * Each section pins its copy briefly while the backdrop drifts behind it.
 */
export function ActsOverlay() {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const scene = (id: string, selectors: { kicker: string; lines: string; copy: string; extra?: string }) => {
        const tl = gsap.timeline({
          defaults: { ease: 'power3.out' },
          scrollTrigger: { trigger: id, start: 'top top', end: 'bottom bottom', scrub: 0.7 },
        });
        tl.fromTo(selectors.kicker, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.08 }, 0.03);
        tl.fromTo(selectors.lines, { yPercent: 116 }, { yPercent: 0, duration: 0.22, stagger: 0.05 }, 0.06);
        tl.fromTo(selectors.copy, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.14 }, 0.22);
        if (selectors.extra) {
          tl.fromTo(selectors.extra, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.12, stagger: 0.035 }, 0.3);
        }
        tl.to(`${id} .scene-inner`, { opacity: 0, yPercent: -7, duration: 0.14, ease: 'power1.in' }, 0.86);
      };

      scene('#coast', { kicker: '.coast-kicker', lines: '.coast-word', copy: '.coast-copy' });
      scene('#city', { kicker: '.city-kicker', lines: '.city-line', copy: '.city-copy' });
      scene('#night', { kicker: '.night-kicker', lines: '.night-line', copy: '.night-copy' });
      scene('#data', { kicker: '.data-kicker', lines: '.data-line', copy: '.data-copy', extra: '.data-cat' });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef}>
      {/* ============================ SCENE 02 — THE COAST ============================ */}
      <section id="coast" className="relative h-[150svh]" aria-label="Scene 02 — The Coast">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/20 to-ink/35" />
          <span className="coast-num t-numeral pointer-events-none absolute right-5 top-[10svh] text-[clamp(4.5rem,13vw,11rem)] opacity-90 md:right-12" aria-hidden="true">
            02
          </span>
          <div className="scene-inner absolute inset-x-0 bottom-0 px-5 pb-20 md:px-9 md:pb-24 lg:px-14">
            <div className="coast-kicker flex items-center gap-3">
              <span className="h-px w-10 bg-coral" />
              <span className="t-mono text-peach">SCENE 02 — THE COAST</span>
            </div>
            <div className="coast-script t-condensed mb-3 mt-4 text-sm tracking-[0.28em] text-cream/85 md:text-base">
              GOLDEN HOUR ON THE BOULEVARD
            </div>
            <h2 className="t-wordmark text-[clamp(2.8rem,9vw,9rem)] text-cream">
              <MaskWords text="FOLLOW THE COAST." wordClass="coast-word" />
            </h2>
            <div className="mt-5 h-px w-full max-w-2xl bg-gradient-to-r from-cream/60 to-transparent" />
            <p className="coast-copy t-body mt-5 max-w-lg text-cream/80 md:text-[1.05rem]">
              Golden hour on the boulevard. Palms, ocean air and a city waking up. This is where Data Vista begins.
            </p>
          </div>
        </div>
      </section>

      {/* ============================ SCENE 03 — THE CITY ============================ */}
      <section id="city" className="relative h-[160svh]" aria-label="Scene 03 — The City">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/45 via-ink/10 to-ink/80" />
          <span className="city-num t-numeral pointer-events-none absolute left-5 top-[10svh] text-[clamp(4.5rem,13vw,11rem)] opacity-90 md:left-12" aria-hidden="true">
            03
          </span>
          <div className="scene-inner absolute inset-x-0 bottom-0 px-5 pb-20 text-right md:px-9 md:pb-24 lg:px-14">
            <div className="city-kicker flex items-center justify-end gap-3">
              <span className="t-mono text-peach">SCENE 03 — THE CITY</span>
              <span className="h-px w-10 bg-coral" />
            </div>
            <div className="city-script t-condensed mb-3 mt-4 text-sm tracking-[0.28em] text-cream/85 md:text-base">
              ELEVATED ROADS · PALM AVENUES · ONE SKYLINE
            </div>
            <h2 className="t-wordmark text-[clamp(2.8rem,9vw,9rem)] text-cream">
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="city-line block">FOUR DISTRICTS.</span>
              </span>
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="city-line block text-peach">ONE CITY.</span>
              </span>
            </h2>
            <div className="ml-auto mt-5 h-px w-full max-w-2xl bg-gradient-to-l from-cream/60 to-transparent" />
            <p className="city-copy t-body ml-auto mt-5 max-w-lg text-cream/80 md:text-[1.05rem]">
              Look across the bay. Every point of light marks a place where the club gathers. Keep moving and the city opens up.
            </p>
          </div>
        </div>
      </section>

      {/* ============================ SCENE 04 — NIGHTLIFE ============================ */}
      <section id="night" className="relative h-[160svh]" aria-label="Scene 04 — Nightlife">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/80 via-ink/25 to-transparent" />
          <span className="night-num t-numeral pointer-events-none absolute right-5 top-[10svh] text-[clamp(4.5rem,13vw,11rem)] opacity-90 md:right-12" aria-hidden="true">
            04
          </span>
          <div className="scene-inner absolute inset-0 flex items-center px-5 md:px-9 lg:px-14">
            <div className="max-w-3xl">
              <div className="night-kicker flex items-center gap-3">
                <span className="h-px w-10 bg-neonpink" />
                <span className="t-mono text-neonpink">SCENE 04 — NEON NIGHT</span>
              </div>
              <div className="night-script t-condensed mb-3 mt-4 text-sm tracking-[0.28em] text-cream/85 md:text-base">
                LATE TRAFFIC · CITY LIGHTS · OPEN ALL NIGHT
              </div>
              <h2 className="t-wordmark text-[clamp(2.8rem,8.6vw,8.6rem)] text-cream">
                <span className="block overflow-hidden pb-[0.05em]">
                  <span className="night-line block">THE CITY</span>
                </span>
                <span className="block overflow-hidden pb-[0.05em]">
                  <span className="night-line block text-peach">AFTER DARK.</span>
                </span>
              </h2>
              <div className="mt-5 h-px w-full max-w-xl bg-gradient-to-r from-cream/60 to-transparent" />
              <p className="night-copy t-body mt-5 max-w-lg text-cream/80 md:text-[1.05rem]">
                Neon wakes up and the coast changes its tune. Talks, builds and late-night ideas under the city lights.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ SCENE 05 — THE DATA ============================ */}
      <section id="data" className="relative h-[160svh]" aria-label="Scene 05 — The Data">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-ink/40" />
          <span className="data-num t-numeral pointer-events-none absolute left-1/2 top-[7svh] -translate-x-1/2 text-[clamp(3.6rem,8vw,7rem)] opacity-70" aria-hidden="true">
            05
          </span>
          <div className="scene-inner absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <div className="data-kicker flex items-center gap-3">
              <span className="h-px w-8 bg-coral" />
              <span className="t-mono text-peach">SCENE 05 — THE DATA</span>
              <span className="h-px w-8 bg-coral" />
            </div>
            <div className="data-script t-condensed mb-3 mt-4 text-sm tracking-[0.28em] text-cream/85 md:text-base">
              FOUR DESTINATIONS · ONE SHARED PURPOSE
            </div>

            <h2 className="t-wordmark text-[clamp(2.6rem,8vw,8rem)] text-cream">
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="data-line block">EVERY LIGHT</span>
              </span>
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="data-line block text-coral">IS A DATA POINT.</span>
              </span>
            </h2>

            <p className="data-copy t-body mt-6 max-w-xl text-cream/80 md:text-[1.05rem]">
              Data Vista is the event platform of The Data Analytics Club. Four destinations, one shared purpose: turn curiosity into skill.
            </p>

            <div className="mt-10 flex w-full max-w-4xl flex-wrap items-stretch justify-center border-y border-cream/15">
              {MISSIONS.map((m) => (
                <div key={m.id} className="data-cat flex-1 basis-1/2 border-cream/10 px-4 py-4 sm:basis-auto md:px-6 md:py-5">
                  <div className="t-mono-sm" style={{ color: m.accent }}>
                    {m.number}
                  </div>
                  <div className="t-condensed mt-1.5 text-sm tracking-[0.18em] text-cream md:text-base">{m.shortName}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
