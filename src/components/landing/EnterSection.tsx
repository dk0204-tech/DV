import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SITE } from '../../data/site';
import { Magnetic } from '../ui/Magnetic';
import { Logo } from '../ui/Logo';
import { SoundToggle } from '../ui/SoundToggle';

gsap.registerPlugin(ScrollTrigger);

interface EnterSectionProps {
  onEnter: () => void;
  onBackToTop: () => void;
}

/** SCENE 05 — ENTER THE WORLD. */
export function EnterSection({ onEnter, onBackToTop }: EnterSectionProps) {
  const rootRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.enter-line',
        { yPercent: 118, rotate: 2 },
        {
          yPercent: 0,
          rotate: 0,
          ease: 'power2.out',
          stagger: 0.1,
          scrollTrigger: { trigger: rootRef.current as Element, start: 'top 72%', end: 'center 52%', scrub: 0.6 },
        },
      );
      gsap.fromTo(
        '.enter-cta',
        { opacity: 0, y: 28 },
        {
          opacity: 1,
          y: 0,
          ease: 'power2.out',
          scrollTrigger: { trigger: rootRef.current as Element, start: 'top 45%', end: 'center 60%', scrub: 0.6 },
        },
      );
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <section
      id="enter"
      ref={rootRef}
      className="relative flex min-h-[135svh] flex-col justify-between overflow-hidden bg-gradient-to-b from-ink/75 via-ink/30 to-ink/95"
      aria-label="Scene 07 — Enter the World"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(255,106,85,0.12),transparent_60%)]" />

      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 pb-10 pt-32 text-center">
        <div className="flex items-center gap-3">
          <span className="h-px w-8 bg-coral" />
          <span className="t-mono text-peach">SCENE 07 — ENTER THE WORLD</span>
          <span className="h-px w-8 bg-coral" />
        </div>

        <h2 className="t-wordmark mt-7 text-[clamp(2.75rem,9.5vw,9.5rem)] text-cream">
          {SITE.finalLines.map((line, i) => (
            <span key={line} className="block overflow-hidden pb-[0.05em]">
              <span className={`enter-line block ${i === 2 ? 'text-coral' : ''}`}>{line}</span>
            </span>
          ))}
        </h2>

        <div className="enter-cta mt-10 flex flex-col items-center gap-5">
          <Magnetic>
            <button type="button" onClick={onEnter} className="btn-primary" data-cursor="ENTER">
              ENTER DATA VISTA
              <svg width="15" height="12" viewBox="0 0 15 12" fill="none" aria-hidden="true">
                <path d="M1 6h12M9 1.5 13.5 6 9 10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </Magnetic>
          <p className="t-mono-sm text-cream/50">ACCESS TERMINAL → WORLD GRID · DEMO BUILD</p>
        </div>
      </div>

      <footer className="relative z-10 flex flex-col gap-5 border-t border-cream/10 bg-ink/60 px-5 py-7 backdrop-blur-sm md:flex-row md:items-center md:justify-between md:gap-8 md:px-9">
        <div className="flex flex-col gap-2">
          <Logo />
          <span className="t-mono-sm text-cream/45">{SITE.club} · {SITE.campus}</span>
        </div>
        <p className="t-mono-sm max-w-md text-cream/40 md:text-center">{SITE.demoNotice}</p>
        <div className="flex flex-wrap items-center gap-5">
          <SoundToggle />
          <Link to="/access" className="t-mono-sm text-cream/70 underline decoration-cream/25 underline-offset-4 hover:text-cream" data-cursor="LOGIN">
            ACCESS PORTAL
          </Link>
          <button type="button" onClick={onBackToTop} className="t-mono-sm text-cream/70 hover:text-cream" data-cursor="TOP">
            BACK TO TOP ↑
          </button>
        </div>
      </footer>
    </section>
  );
}
