import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { Logo } from '../ui/Logo';
import { SoundToggle } from '../ui/SoundToggle';

interface LandingHudProps {
  visible: boolean;
  onNavigate: (id: 'missions' | 'city') => void;
}

/** Quiet top navigation: brand, three clear links, sound and sign-in. */
export function LandingHud({ visible, onNavigate }: LandingHudProps) {
  const headerRef = useRef<HTMLElement>(null);

  // While hidden (intro or off-screen), the header must not take keyboard focus.
  useEffect(() => {
    if (headerRef.current) headerRef.current.inert = !visible;
  }, [visible]);

  return (
    <header
      ref={headerRef}
      aria-hidden={!visible}
      className={cn(
        'pointer-events-none fixed inset-x-0 top-0 z-40 transition-opacity duration-700',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div className="pointer-events-auto flex items-center justify-between gap-4 bg-gradient-to-b from-ink/80 via-ink/40 to-transparent px-5 py-3.5 md:px-9 md:py-4">
        <Link to="/" className="flex items-center gap-3 text-cream" aria-label="DATAVISTA home" data-cursor="HOME">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-8 md:flex">
          <button
            type="button"
            onClick={() => onNavigate('missions')}
            className="t-condensed text-xs tracking-[0.22em] text-cream/75 transition-colors hover:text-cream"
            data-cursor="EVENTS"
          >
            EVENTS
          </button>
          <button
            type="button"
            onClick={() => onNavigate('city')}
            className="t-condensed text-xs tracking-[0.22em] text-cream/75 transition-colors hover:text-cream"
            data-cursor="CITY"
          >
            THE CITY
          </button>
          <Link
            to="/world"
            className="t-condensed text-xs tracking-[0.22em] text-cream/75 transition-colors hover:text-cream"
            data-cursor="MAP"
          >
            WORLD MAP
          </Link>
        </nav>

        <div className="flex items-center gap-3 md:gap-5">
          <SoundToggle />
          <span className="hidden h-4 w-px bg-cream/20 sm:block" />
          <Link
            to="/access"
            className="btn-ghost whitespace-nowrap !px-4 !py-2 !text-[0.68rem]"
            data-cursor="SIGN IN"
          >
            SIGN IN <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </header>
  );
}
