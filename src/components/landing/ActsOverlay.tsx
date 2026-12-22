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
 * Scenes 02–05: scroll-controlled typography over the real-time city.
 * Only the headline and one short line per scene — no scene numbers or HUD chrome.
 * With reduced motion the text sits still and fully visible; nothing is hidden.
 */
export function ActsOverlay() {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const scene = (id: string, selectors: { lines: string; copy: string; extra?: string }) => {
          const tl = gsap.timeline({
            defaults: { ease: 'power3.out' },
            scrollTrigger: { trigger: id, start: 'top top', end: 'bottom bottom', scrub: 0.7 },
          });
          tl.fromTo(selectors.lines, { yPercent: 116 }, { yPercent: 0, duration: 0.24, stagger: 0.05 }, 0.06);
          tl.fromTo(selectors.copy, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.14 }, 0.22);
          if (selectors.extra) {
            tl.fromTo(selectors.extra, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.12, stagger: 0.035 }, 0.3);
          }
          tl.to(`${id} .scene-inner`, { opacity: 0, yPercent: -7, duration: 0.14, ease: 'power1.in' }, 0.86);
        };

        scene('#coast', { lines: '.coast-word', copy: '.coast-copy' });
        scene('#city', { lines: '.city-line', copy: '.city-copy' });
        scene('#night', { lines: '.night-line', copy: '.night-copy' });
        scene('#data', { lines: '.data-line', copy: '.data-copy', extra: '.data-cat' });
      }, rootRef);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  return (
    <div ref={rootRef}>
      {/* ============================ SCENE 02 — THE COAST ============================ */}
      <section id="coast" className="relative h-[150svh]" aria-label="Scene 02 — The Coast">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/10 to-ink/25" />
          <div className="scene-inner absolute inset-x-0 bottom-0 px-5 pb-20 md:px-9 md:pb-24 lg:px-14">
            <h2 className="t-wordmark text-[clamp(2.8rem,9vw,9rem)] text-cream">
              <MaskWords text="FOLLOW THE COAST." wordClass="coast-word" />
            </h2>
            <div className="mt-5 h-px w-full max-w-2xl bg-gradient-to-r from-amber/70 to-transparent" />
            <p className="coast-copy t-body mt-5 max-w-lg text-cream/85 md:text-[1.05rem]">
              Golden hour on the boulevard. Palms, ocean air, and a city waking up.
            </p>
          </div>
        </div>
      </section>

      {/* ============================ SCENE 03 — THE CITY ============================ */}
      <section id="city" className="relative h-[160svh]" aria-label="Scene 03 — The City">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/35 via-ink/5 to-ink/80" />
          <div className="scene-inner absolute inset-x-0 bottom-0 px-5 pb-20 text-right md:px-9 md:pb-24 lg:px-14">
            <h2 className="t-wordmark text-[clamp(2.8rem,9vw,9rem)] text-cream">
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="city-line block">FOUR DISTRICTS.</span>
              </span>
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="city-line t-grad block">ONE CITY.</span>
              </span>
            </h2>
            <div className="ml-auto mt-5 h-px w-full max-w-2xl bg-gradient-to-l from-amber/70 to-transparent" />
            <p className="city-copy t-body ml-auto mt-5 max-w-lg text-cream/85 md:text-[1.05rem]">
              Every light along the bay marks a place where the club gathers. Keep moving and the city opens up.
            </p>
          </div>
        </div>
      </section>

      {/* ============================ SCENE 04 — NIGHTLIFE ============================ */}
      <section id="night" className="relative h-[160svh]" aria-label="Scene 04 — Nightlife">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink/85 via-ink/20 to-transparent" />
          <div className="scene-inner absolute inset-0 flex items-center px-5 md:px-9 lg:px-14">
            <div className="max-w-3xl">
              <h2 className="t-wordmark text-[clamp(2.8rem,8.6vw,8.6rem)] text-cream">
                <span className="block overflow-hidden pb-[0.05em]">
                  <span className="night-line block">THE CITY</span>
                </span>
                <span className="block overflow-hidden pb-[0.05em]">
                  <span className="night-line t-grad block">AFTER DARK.</span>
                </span>
              </h2>
              <div className="mt-5 h-px w-full max-w-xl bg-gradient-to-r from-amber/70 to-transparent" />
              <p className="night-copy t-body mt-5 max-w-lg text-cream/85 md:text-[1.05rem]">
                The city lights come on and the coast changes its tune. Late talks, builds and ideas after dark.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================ SCENE 05 — THE DATA ============================ */}
      <section id="data" className="relative h-[160svh]" aria-label="Scene 05 — The Data">
        <div className="sticky top-0 h-[100svh] overflow-hidden">
          <div className="pointer-events-none absolute inset-0 bg-ink/35" />
          <div className="scene-inner absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
            <h2 className="t-wordmark text-[clamp(2.6rem,8vw,8rem)] text-cream">
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="data-line block">EVERY LIGHT</span>
              </span>
              <span className="block overflow-hidden pb-[0.05em]">
                <span className="data-line t-grad block">IS A DATA POINT.</span>
              </span>
            </h2>

            <p className="data-copy t-body mt-6 max-w-xl text-cream/85 md:text-[1.05rem]">
              DATAVISTA is the event experience of The Data Analytics Club. Four destinations, one shared purpose: turn
              curiosity into skill.
            </p>

            <div className="mt-10 flex w-full max-w-4xl flex-wrap items-center justify-center gap-x-8 gap-y-4 border-y border-cream/15 px-4 py-5 md:gap-x-12">
              {MISSIONS.map((m) => (
                <div key={m.id} className="data-cat flex items-center gap-2.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: m.accent }} aria-hidden="true" />
                  <span className="t-condensed text-sm tracking-[0.2em] text-cream md:text-base">{m.shortName}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
