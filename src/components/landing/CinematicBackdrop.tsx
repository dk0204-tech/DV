import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface BackdropProps {
  reduced: boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/**
 * Fixed cinematic backdrop. Four original scene plates cross-fade and drift with
 * the scroll position, so the page reads as one continuous camera journey:
 * golden-hour coast -> coastal city from above -> neon nightlife -> city of data.
 * It is plain image + CSS transforms: no WebGL, so it always renders.
 */
export function CinematicBackdrop({ reduced }: BackdropProps) {
  const layerRefs = useRef<Array<HTMLImageElement | null>>([]);

  useEffect(() => {
    const layers = layerRefs.current;

    const reset = () => {
      layers.forEach((el, i) => {
        if (!el) return;
        el.style.opacity = i === 0 ? '1' : '0';
        el.style.transform = 'none';
      });
    };

    if (reduced) {
      reset();
      // Without motion: still show the matching scene plate for each section.
      const st = ScrollTrigger.create({
        trigger: '#stage-track',
        start: 'top top',
        end: 'bottom bottom',
        onUpdate: (self) => {
          const s = self.progress;
          const o = [
            1 - smooth(0.20, 0.29, s),
            smooth(0.20, 0.29, s) * (1 - smooth(0.50, 0.60, s)),
            smooth(0.50, 0.60, s) * (1 - smooth(0.79, 0.89, s)),
            smooth(0.79, 0.89, s),
          ];
          layers.forEach((el, i) => {
            if (el) el.style.opacity = o[i].toFixed(3);
          });
        },
      });
      return () => st.kill();
    }

    const update = (s: number) => {
      const set = (i: number, opacity: number, tx: number, ty: number, scale: number) => {
        const el = layers[i];
        if (!el) return;
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0) scale(${scale.toFixed(4)})`;
      };

      // cross-fades aligned with the sticky scene sections
      const p0 = clamp01(s / 0.29);
      const p1 = clamp01((s - 0.20) / (0.60 - 0.20));
      const p2 = clamp01((s - 0.50) / (0.89 - 0.50));
      const p3 = clamp01((s - 0.79) / (1 - 0.79));

      const e0 = easeInOut(p0);
      const e1 = easeInOut(p1);
      const e2 = easeInOut(p2);
      const e3 = easeInOut(p3);

      set(0, 1 - smooth(0.20, 0.29, s), 0, -2.2 * e0, 1.07 + 0.07 * e0);
      set(1, smooth(0.20, 0.29, s) * (1 - smooth(0.50, 0.60, s)), -2.4 + 4.8 * e1, -1.4 * e1, 1.08 + 0.07 * e1);
      set(2, smooth(0.50, 0.60, s) * (1 - smooth(0.79, 0.89, s)), 2.2 - 4.4 * e2, -1.2 * e1 * 0.4, 1.1 + 0.05 * e2);
      set(3, smooth(0.79, 0.89, s), -1.6 + 3.2 * e3, 1.0 - 2.2 * e3, 1.12 - 0.05 * e3);
    };

    let lastS = 0;
    const stageST = ScrollTrigger.create({
      trigger: '#stage-track',
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => {
        lastS = self.progress;
        update(lastS);
      },
    });
    const heroST = ScrollTrigger.create({
      trigger: '#hero',
      start: 'top top',
      end: 'bottom top',
      onUpdate: (self) => {
        // gentle push-in as the hero leaves the frame
        const el = layers[0];
        if (el && self.progress > 0 && lastS === 0) {
          const t = easeInOut(self.progress);
          el.style.transform = `translate3d(0, ${(-1.4 * t).toFixed(2)}%, 0) scale(${(1.07 + 0.04 * t).toFixed(4)})`;
        }
      },
    });
    update(0);

    return () => {
      stageST.kill();
      heroST.kill();
    };
  }, [reduced]);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-ink" aria-hidden="true">
      <div className="backdrop-intro absolute inset-0 origin-center">
        <img
          ref={(el) => {
            layerRefs.current[0] = el;
          }}
          src="/assets/scenes/scene-arrival.jpg"
          alt=""
          width={1392}
          height={752}
          className="absolute inset-0 h-full w-full scale-[1.06] object-cover will-change-transform"
          decoding="async"
        />
        <img
          ref={(el) => {
            layerRefs.current[1] = el;
          }}
          src="/assets/scenes/scene-city.jpg"
          alt=""
          width={1392}
          height={752}
          className="absolute inset-0 h-full w-full scale-[1.06] object-cover opacity-0 will-change-transform"
          decoding="async"
          loading="lazy"
        />
        <img
          ref={(el) => {
            layerRefs.current[2] = el;
          }}
          src="/assets/scenes/scene-night.jpg"
          alt=""
          width={1392}
          height={752}
          className="absolute inset-0 h-full w-full scale-[1.06] object-cover opacity-0 will-change-transform"
          decoding="async"
          loading="lazy"
        />
        <img
          ref={(el) => {
            layerRefs.current[3] = el;
          }}
          src="/assets/scenes/scene-data.jpg"
          alt=""
          width={1392}
          height={752}
          className="absolute inset-0 h-full w-full scale-[1.06] object-cover opacity-0 will-change-transform"
          decoding="async"
          loading="lazy"
        />
      </div>
    </div>
  );
}
