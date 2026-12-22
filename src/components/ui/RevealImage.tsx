import { useEffect, useRef, useState } from 'react';
import { cn } from '../../lib/utils';
import { usePrefersReducedMotion } from '../../hooks/useEnvironment';

interface RevealImageProps {
  src: string;
  alt: string;
  className?: string;
  /** Background colour shown behind the image while it loads. */
  bgClassName?: string;
  /** Fade and settle the image when it enters the viewport. */
  reveal?: boolean;
  eager?: boolean;
}

/**
 * Event artwork with a light CSS-only reveal and hover push-in.
 * It uses a plain <img>, so the world map and event panels do not open
 * extra WebGL contexts for ordinary photographs. Reduced-motion users get
 * the image immediately with no transform.
 */
export function RevealImage({
  src,
  alt,
  className,
  bgClassName = 'bg-[#15162e]',
  reveal = true,
  eager = false,
}: RevealImageProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [inView, setInView] = useState(!reveal || reduced);

  useEffect(() => {
    if (!reveal || reduced) {
      setInView(true);
      return;
    }
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reveal, reduced]);

  return (
    <div ref={wrapRef} className={cn('reveal-media', inView && 'is-in', bgClassName, className)}>
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        className="h-full w-full select-none object-cover"
      />
    </div>
  );
}
