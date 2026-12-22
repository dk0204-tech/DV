import { useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { MISSIONS } from '../../data/events';
import { SITE } from '../../data/site';
import type { DemoSession } from '../../services/authService';
import { cn } from '../../lib/utils';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { Logo } from '../ui/Logo';

interface ProfilePanelProps {
  open: boolean;
  user: DemoSession | null;
  onClose: () => void;
  onSignOut: () => void;
  onResetDemo: () => void;
  onWithdraw: (id: string) => void;
  onOpenMission: (id: string) => void;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'DV';

export function ProfilePanel({ open, user, onClose, onSignOut, onResetDemo, onWithdraw, onOpenMission }: ProfilePanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const handleClose = useCallback(() => onClose(), [onClose]);
  useFocusTrap(open, panelRef, closeRef, handleClose);

  // A closed off-screen panel must not keep keyboard-focusable controls.
  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = !open;
  }, [open]);

  return (
    <>
      {/* backdrop */}
      <button
        type="button"
        aria-label="Close profile panel"
        onClick={onClose}
        tabIndex={-1}
        className={cn(
          'fixed inset-0 z-40 bg-ink/50 backdrop-blur-[2px] transition-opacity duration-500',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />
      <aside
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Account panel"
        aria-hidden={!open}
        className={cn(
          'hud-panel fixed right-0 top-0 z-[55] flex h-full w-[min(410px,100vw)] flex-col border-l border-cream/15 transition-transform duration-700 ease-cinema',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div className="flex items-center justify-between border-b border-cream/10 px-6 py-5">
          <div className="t-display text-2xl text-cream">YOUR ACCOUNT</div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            data-cursor="CLOSE"
            className="grid h-9 w-9 place-items-center rounded-full border border-cream/25 text-cream/85 transition-colors hover:border-amber hover:text-amber"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="thin-scrollbar flex-1 overflow-y-auto px-6 py-6">
          {user ? (
            <>
              <div className="flex items-center gap-4">
                <div
                  className="grid h-16 w-16 shrink-0 place-items-center rounded-full font-wordmark text-xl text-[#fff7ea]"
                  style={{ background: 'linear-gradient(180deg, #4c5fca 0%, #813dbb 30%, #cc46a0 55%, #f76685 75%, #ffa948 100%)' }}
                >
                  {initials(user.name)}
                </div>
                <div className="min-w-0">
                  <div className="t-display truncate text-2xl leading-tight text-cream">{user.name}</div>
                  <div className="truncate font-mono text-[11px] tracking-wide text-cream/60">{user.email}</div>
                  <div className="mt-1.5 inline-flex items-center gap-1.5 border border-amber/50 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.2em] text-amber">
                    <span className="h-1 w-1 rounded-full bg-amber" /> DEMO SESSION
                  </div>
                </div>
              </div>

              <dl className="mt-6 border-t border-cream/10">
                {(
                  [
                    ['TEAM', user.teamName],
                    ['TEAM SIZE', `${user.teamSize} ${user.teamSize === 1 ? 'member' : 'members'}`],
                    ['SIGNED IN VIA', user.method === 'register' ? 'Demo registration' : 'Demo sign-in'],
                    ['SESSION STARTED', new Date(user.startedAt).toLocaleString()],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="flex items-start justify-between gap-4 border-b border-cream/10 py-3">
                    <dt className="t-mono-sm w-28 shrink-0 pt-0.5 text-cream/45">{k}</dt>
                    <dd className="text-right text-sm font-light tracking-wide text-cream/90">{v}</dd>
                  </div>
                ))}
              </dl>

              <div className="mt-7">
                <div className="flex items-center justify-between">
                  <div className="t-mono text-cream/70">SAVED EVENTS</div>
                  <span className="t-mono-sm text-cream/40">{user.accepted.length} / {MISSIONS.length}</span>
                </div>
                {user.accepted.length === 0 ? (
                  <p className="mt-3 border border-dashed border-cream/15 px-4 py-5 text-center text-sm font-light tracking-wide text-cream/55">
                    No saved events yet. Close this panel, pick a destination on the map and open its details.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2">
                    {user.accepted.map((id) => {
                      const m = MISSIONS.find((x) => x.id === id);
                      if (!m) return null;
                      return (
                        <li key={id} className="flex items-center gap-3 border border-cream/12 bg-ink/40 px-3 py-2.5">
                          <span className="h-2.5 w-2.5 shrink-0 rotate-45" style={{ background: m.accent }} />
                          <button
                            type="button"
                            onClick={() => onOpenMission(m.id)}
                            className="min-w-0 flex-1 text-left"
                            data-cursor="OPEN"
                          >
                            <div className="truncate font-condensed text-sm font-medium uppercase tracking-[0.16em] text-cream">{m.shortName}</div>
                            <div className="t-mono-sm text-cream/45">{m.locationLabel.toUpperCase()}</div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onWithdraw(m.id)}
                            className="t-mono-sm shrink-0 border border-cream/20 px-2 py-1.5 text-cream/70 transition-colors hover:border-coral hover:text-coral"
                            aria-label={`Withdraw from ${m.name}`}
                          >
                            REMOVE
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="mt-8 flex flex-col gap-2.5">
                <Link to="/" className="btn-primary justify-center !py-3.5" data-cursor="HOME">
                  BACK TO HOME
                </Link>
                <button type="button" onClick={onSignOut} className="btn-ghost justify-center !py-3.5" data-cursor="SIGN OUT">
                  END DEMO SESSION
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-4">
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-dashed border-cream/30 font-display text-xl text-cream/50">?</div>
                <div>
                  <div className="t-display text-2xl leading-tight text-cream">GUEST</div>
                  <div className="font-mono text-[11px] tracking-wide text-cream/60">Not signed in · browsing as guest</div>
                </div>
              </div>
              <p className="mt-6 text-sm font-light leading-relaxed tracking-wide text-cream/70">
                You can explore every destination and read every event detail. Sign in to save events to your demo profile.
              </p>
              <Link to={`/access?next=${encodeURIComponent('/world')}`} className="btn-primary mt-6 w-full justify-center !py-3.5" data-cursor="SIGN IN">
                SIGN IN TO SAVE EVENTS
              </Link>
            </>
          )}

          <div className="mt-8 border-t border-cream/10 pt-5">
            <Logo />
            <p className="t-mono-sm mt-3 leading-relaxed text-cream/40">{SITE.demoNotice}</p>
            {user && (
              <button
                type="button"
                onClick={onResetDemo}
                className="t-mono-sm mt-4 text-coral/80 underline decoration-coral/30 underline-offset-4 hover:text-coral"
                data-cursor="RESET"
              >
                RESET ALL DEMO DATA
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
