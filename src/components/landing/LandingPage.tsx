import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createCityWorld, type CityWorld } from '../../engine/cityWorld';
import { useEnvironment } from '../../hooks/useEnvironment';
import { useSound } from '../../context/SoundContext';
import { useAuth } from '../../context/AuthContext';
import { SITE, type ActId } from '../../data/site';
import { MISSIONS, getMission, type MissionId } from '../../data/events';
import { CinematicBackdrop } from './CinematicBackdrop';
import { HeroOverlay } from './HeroOverlay';
import { LandingHud } from './LandingHud';
import { ActsOverlay } from './ActsOverlay';
import { MissionsSection } from './MissionsSection';
import { EnterSection } from './EnterSection';

gsap.registerPlugin(ScrollTrigger);

type Phase = 'intro' | 'ready';

/**
 * Landing page — a real-time 3D coastal city with a scroll-driven cinematic
 * camera and clickable event destinations. If WebGL is unavailable (or the
 * visitor prefers reduced motion), it falls back to the image sequence.
 */
export default function LandingPage() {
  const navigate = useNavigate();
  const env = useEnvironment();
  const { play } = useSound();
  const { user } = useAuth();

  // `?skipintro` jumps straight to the interactive hero (useful for QA).
  const skipIntroRef = useRef<boolean>(
    env.reducedMotion || new URLSearchParams(window.location.search).has('skipintro'),
  );
  const skipIntro = skipIntroRef.current;
  const [phase, setPhase] = useState<Phase>(() => (skipIntro ? 'ready' : 'intro'));
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  const [activeAct, setActiveAct] = useState('hero');
  const [selectedDest, setSelectedDest] = useState<MissionId | null>(null);
  const [engineFailed, setEngineFailed] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const worldRef = useRef<CityWorld | null>(null);
  const leavingRef = useRef(false);
  const anchorRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const selectedDestRef = useRef<MissionId | null>(null);

  const useCanvas = env.use3D && !engineFailed;
  const selectedMission = getMission(selectedDest);

  /* ------------------------------------------------------------------ */
  /*  Smooth scroll + reset                                              */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    const raf = requestAnimationFrame(() => window.scrollTo(0, 0));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (env.reducedMotion) return;
    const lenis = new Lenis({
      lerp: 0.09,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5,
      smoothWheel: true,
    });
    lenisRef.current = lenis;
    const onScroll = () => ScrollTrigger.update();
    lenis.on('scroll', onScroll);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [env.reducedMotion]);

  /* ------------------------------------------------------------------ */
  /*  Real-time 3D world                                                 */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!useCanvas) return;
    const host = canvasHostRef.current;
    if (!host) return;
    // A fresh canvas per mount avoids reusing a WebGL context that was disposed on a strict-mode remount.
    const canvas = document.createElement('canvas');
    canvas.className = 'block h-full w-full';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    let world: CityWorld | null = null;
    try {
      world = createCityWorld(canvas, {
        tier: env.tier,
        onAnchors: (anchors) => {
          for (const id of Object.keys(anchors)) {
            const el = anchorRefs.current[id];
            if (!el) continue;
            const a = anchors[id];
            const show = a.visible && !(selectedDestRef.current && selectedDestRef.current !== id);
            el.style.opacity = show ? '1' : '0';
            el.style.pointerEvents = show ? 'auto' : 'none';
            el.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
        },
        onFocusChange: (id) => {
          if (!id) setSelectedDest(null);
        },
      });
    } catch (err) {
      console.warn('DATAVISTA: WebGL world unavailable — using the cinematic image fallback.', err);
      canvas.remove();
      setEngineFailed(true);
      return;
    }
    worldRef.current = world;
    world.setScroll(0);
    return () => {
      world?.dispose();
      worldRef.current = null;
      canvas.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useCanvas, env.tier]);

  selectedDestRef.current = selectedDest;

  /* ------------------------------------------------------------------ */
  /*  Opening reveal                                                     */
  /* ------------------------------------------------------------------ */
  useLayoutEffect(() => {
    if (phase !== 'intro') return;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        onComplete: () => setPhase('ready'),
      });
      tl.set('.hero-line', { yPercent: 118, rotate: 3 })
        .set('.hero-dv', { opacity: 0, scale: 0.6, rotate: -18 })
        .set('.hero-kicker', { opacity: 0, x: -28 })
        .set(['.hero-sub', '.hero-invite', '.hero-cta', '.hero-scroll'], { opacity: 0 })
        .set('.hero-rule', { scaleX: 0 })
        .fromTo('.world-canvas', { opacity: 0 }, { opacity: 1, duration: 1.6, ease: 'power2.out' }, 0)
        .to('.hero-line', { yPercent: 0, rotate: 0, duration: 1.25, stagger: 0.12, ease: 'expo.out' }, 0.45)
        .to('.hero-dv', { opacity: 1, scale: 1, rotate: -4, duration: 1.1, ease: 'back.out(1.6)' }, 0.75)
        .to('.hero-kicker', { opacity: 1, x: 0, duration: 0.8, ease: 'power3.out' }, 1.05)
        .to('.hero-rule', { scaleX: 1, duration: 1.2, ease: 'power2.inOut' }, 1.35)
        .fromTo('.hero-sub', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.85 }, 1.45)
        .fromTo('.hero-invite', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.85 }, 1.68)
        .fromTo('.hero-cta', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.85 }, 1.9)
        .to('.hero-scroll', { opacity: 1, duration: 0.8 }, 2.15);
    }, rootRef);
    return () => ctx.revert();
  }, [phase]);

  useEffect(() => {
    if (phase === 'ready') {
      requestAnimationFrame(() => {
        ScrollTrigger.refresh();
        lenisRef.current?.scrollTo(0, { immediate: true });
      });
    }
  }, [phase]);

  /* ------------------------------------------------------------------ */
  /*  Scroll -> 3D camera, active scene rail                             */
  /* ------------------------------------------------------------------ */
  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      // Whole-page progress drives the camera from arrival to the data district.
      ScrollTrigger.create({
        trigger: '#hero',
        start: 'top top',
        endTrigger: '#stage-track',
        end: 'bottom bottom',
        onUpdate: (self) => {
          worldRef.current?.setScroll(self.progress);
        },
      });

      // progress rail
      ScrollTrigger.create({
        trigger: '#stage-track',
        start: 'top bottom',
        end: 'bottom bottom',
        onUpdate: (self) => {
          if (railFillRef.current) {
            railFillRef.current.style.transform = `scaleY(${Math.min(1, Math.max(0.08, self.progress * 0.75 + 0.12))})`;
          }
        },
      });

      // active scene for the HUD rail
      SITE.acts.forEach((act) => {
        const el = document.getElementById(act.id);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 60%',
          end: 'bottom 40%',
          onToggle: (self) => {
            if (self.isActive) setActiveAct(act.id);
          },
        });
      });

      // hero drifts away as the journey begins
      gsap.to('#hero-inner', {
        yPercent: -14,
        opacity: 0.1,
        ease: 'none',
        scrollTrigger: { trigger: '#hero', start: 'top top', end: 'bottom top', scrub: true },
      });
    }, rootRef);

    const refresh = () => ScrollTrigger.refresh();
    const raf = requestAnimationFrame(refresh);
    if (document.fonts?.ready) void document.fonts.ready.then(refresh);
    window.addEventListener('load', refresh);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('load', refresh);
      ctx.revert();
    };
  }, []);

  /* ------------------------------------------------------------------ */
  /*  Pointer -> subtle camera parallax                                  */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    if (!useCanvas || env.isTouch) return;
    const onMove = (e: PointerEvent) => {
      worldRef.current?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [useCanvas, env.isTouch]);

  /* ------------------------------------------------------------------ */
  /*  Navigation helpers                                                 */
  /* ------------------------------------------------------------------ */
  const scrollToId = useCallback(
    (id: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (lenisRef.current) {
        lenisRef.current.scrollTo(el, {
          duration: id === 'hero' ? 2.2 : 1.6,
          easing: (t: number) => 1 - Math.pow(1 - t, 3),
        });
      } else {
        el.scrollIntoView({ behavior: env.reducedMotion ? 'auto' : 'smooth', block: 'start' });
      }
    },
    [env.reducedMotion],
  );

  const handleBegin = useCallback(() => {
    play('click');
    scrollToId('coast');
  }, [play, scrollToId]);

  const handleNavigate = useCallback(
    (id: ActId) => {
      play('click');
      scrollToId(id);
    },
    [play, scrollToId],
  );

  const handleBackToTop = useCallback(() => {
    play('click');
    scrollToId('hero');
  }, [play, scrollToId]);

  const handleDestination = useCallback(
    (id: MissionId) => {
      play('select');
      worldRef.current?.focus(id);
      setSelectedDest(id);
    },
    [play],
  );

  const handleCloseDestination = useCallback(() => {
    play('click');
    worldRef.current?.clearFocus();
    setSelectedDest(null);
  }, [play]);

  const handleDestinationAction = useCallback(
    (id: MissionId, action: 'open' | 'register') => {
      play('confirm');
      const dest = `/world?mission=${id}`;
      if (action === 'register' && !user) {
        navigate(`/access?next=${encodeURIComponent(dest)}`);
      } else {
        navigate(dest);
      }
    },
    [navigate, play, user],
  );

  const handleEnter = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    play('confirm');
    const overlay = wipeRef.current;
    const go = () => navigate('/access');
    if (overlay && !env.reducedMotion) {
      gsap
        .timeline({ onComplete: go })
        .set(overlay, { display: 'flex' })
        .fromTo(overlay, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power4.inOut' })
        .fromTo('.wipe-mark', { yPercent: 115 }, { yPercent: 0, duration: 0.45, ease: 'power3.out' }, '-=0.22');
    } else {
      go();
    }
  }, [env.reducedMotion, navigate, play]);

  const concealed = phase === 'intro';

  return (
    <div ref={rootRef} className="relative bg-ink text-cream">
      {/* ---------- Fixed world layer ---------- */}
      <div className="fixed inset-0 z-0 overflow-hidden bg-ink">
        {useCanvas ? (
          <div ref={canvasHostRef} className="world-canvas h-full w-full" aria-hidden="true" />
        ) : (
          <CinematicBackdrop reduced={env.reducedMotion} />
        )}
      </div>

      {/* ---------- Subtle cinematic grade ---------- */}
      <div className="pointer-events-none fixed inset-0 z-10 bg-[radial-gradient(ellipse_at_center,transparent_58%,rgba(7,6,10,0.45)_100%)]" />
      <div className="grain pointer-events-none fixed inset-0 z-10 overflow-hidden" />

      {/* ---------- Interactive destination markers (anchored in 3D) ---------- */}
      {useCanvas && (
        <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-label="Event destinations">
          {MISSIONS.map((m) => (
            <button
              key={m.id}
              ref={(el) => {
                anchorRefs.current[m.id] = el;
              }}
              type="button"
              onClick={() => handleDestination(m.id)}
              aria-label={`Explore ${m.shortName} at ${m.locationLabel}`}
              data-cursor={m.shortName.toUpperCase()}
              className="group pointer-events-none fixed left-0 top-0 flex items-center gap-2 rounded-full border bg-ink/75 px-3 py-1.5 font-condensed text-[11px] font-medium uppercase tracking-[0.16em] text-cream backdrop-blur-md transition-[border-color,background-color] duration-300 hover:bg-ink/90"
              style={{ opacity: 0, borderColor: `${m.accent}99`, willChange: 'transform, opacity', transition: 'opacity .35s ease, border-color .3s ease' }}
            >
              <span
                className="grid h-5 w-5 shrink-0 place-items-center rounded-full font-mono text-[9px] font-semibold text-ink"
                style={{ background: m.accent }}
              >
                {m.number}
              </span>
              <span className="whitespace-nowrap">{m.shortName}</span>
            </button>
          ))}
        </div>
      )}

      {/* ---------- Destination panel ---------- */}
      <aside
        aria-label="Destination information"
        aria-hidden={!selectedMission}
        className={`hud-panel fixed z-40 flex flex-col overflow-hidden transition-transform duration-700 ease-cinema inset-x-0 bottom-0 max-h-[72svh] rounded-t-xl border-t border-cream/12 lg:inset-x-auto lg:bottom-auto lg:right-6 lg:top-24 lg:h-auto lg:max-h-[calc(100svh-140px)] lg:w-[390px] lg:rounded-none lg:border lg:border-cream/12 ${
          selectedMission ? 'translate-y-0 lg:translate-x-0' : 'translate-y-[105%] lg:translate-x-[calc(100%+2rem)] lg:translate-y-0'
        }`}
      >
        {selectedMission && (
          <div className="thin-scrollbar overflow-y-auto overscroll-contain">
            <div className="relative h-[26svh] shrink-0 overflow-hidden lg:h-[168px]">
              <img src={selectedMission.image} alt={`${selectedMission.locationLabel} — ${selectedMission.name}`} className="absolute inset-0 h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0a0f1e] via-[#0a0f1e]/25 to-transparent" />
              <div className="absolute left-5 top-4 flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: selectedMission.accent }} />
                <span className="t-mono-sm text-cream/85">DESTINATION {selectedMission.number} / 04</span>
              </div>
              <button
                type="button"
                onClick={handleCloseDestination}
                aria-label="Close destination panel"
                data-cursor="BACK"
                className="absolute right-4 top-3.5 grid h-9 w-9 place-items-center rounded-full border border-cream/25 bg-ink/60 text-cream/85 backdrop-blur-md transition-colors hover:border-coral hover:text-coral"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                  <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </button>
            </div>

            <div className="px-5 pb-5 pt-4 lg:px-6">
              <div className="t-mono-sm" style={{ color: selectedMission.accent }}>
                {selectedMission.category.toUpperCase()}
              </div>
              <h2 className="t-display mt-1.5 text-[clamp(2.2rem,7vw,3rem)] leading-[0.9] text-cream">{selectedMission.name}</h2>
              <p className="t-tagline mt-2 text-base text-peach">{selectedMission.tagline}</p>
              <p className="t-body mt-3 text-[0.9rem] text-cream/75">{selectedMission.description}</p>

              <div className="mt-4 border-t border-cream/10 pt-3">
                <div className="flex items-center justify-between gap-3 py-1.5">
                  <span className="t-mono-sm text-cream/45">VENUE</span>
                  <span className="text-right text-sm font-light tracking-wide text-cream/85">{selectedMission.locationLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-3 py-1.5">
                  <span className="t-mono-sm text-cream/45">WHEN</span>
                  <span className="text-right text-sm font-light tracking-wide text-cream/85">{selectedMission.date}</span>
                </div>
              </div>

              <div className="mt-4 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => handleDestinationAction(selectedMission.id, 'register')}
                  className="btn-primary justify-center !py-3.5"
                  data-cursor="REGISTER"
                >
                  {selectedMission.ctaLabel}
                </button>
                <button
                  type="button"
                  onClick={() => handleDestinationAction(selectedMission.id, 'open')}
                  className="btn-ghost justify-center !py-3.5"
                  data-cursor="WORLD MAP"
                >
                  VIEW ON WORLD MAP →
                </button>
              </div>
              <p className="t-mono-sm mt-3 text-center text-cream/40">
                {user ? 'DEMO REGISTRATION · NOTHING IS SENT TO A SERVER' : 'GUEST VIEW · SIGN IN TO MARK THIS DESTINATION'}
              </p>
            </div>
          </div>
        )}
      </aside>

      <LandingHud visible={!concealed} activeAct={activeAct} onNavigate={handleNavigate} railFillRef={railFillRef} />

      {/* ---------- Scroll content ---------- */}
      <main className="relative z-20">
        <section id="hero" className="relative h-[100svh] min-h-[520px]" aria-label="Scene 01 — Arrival">
          <div id="hero-inner" className="h-full w-full">
            <HeroOverlay onBegin={handleBegin} concealed={concealed} />
          </div>
        </section>

        <div id="stage-track">
          <ActsOverlay />
        </div>

        <MissionsSection />
        <EnterSection onEnter={handleEnter} onBackToTop={handleBackToTop} />
      </main>

      {/* ---------- Stage transition wipe ---------- */}
      <div
        ref={wipeRef}
        className="fixed inset-0 z-[90] hidden items-center justify-center bg-gradient-to-br from-[#0a1024] via-[#3a1550] to-[#b32458]"
        aria-hidden="true"
      >
        <div className="overflow-hidden px-4 text-center">
          <div className="wipe-mark font-display text-[clamp(2.4rem,9vw,7rem)] leading-none tracking-[0.12em] text-cream">DATAVISTA</div>
        </div>
      </div>
    </div>
  );
}
