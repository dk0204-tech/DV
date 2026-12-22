import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getMission, MISSIONS, type Mission, type MissionId } from '../data/events';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { cn } from '../lib/utils';
import { Logo } from '../components/ui/Logo';
import { SoundToggle } from '../components/ui/SoundToggle';
import { MapViewport, type MapHandle } from '../components/world/MapViewport';
import { MissionPanel } from '../components/world/MissionPanel';
import { ProfilePanel } from '../components/world/ProfilePanel';
import { ExploreModal } from '../components/world/ExploreModal';

function initialsOf(name: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'DV';
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

/** STAGE 03 — THE INTERACTIVE WORLD. */
export default function WorldPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { user, ready, signOut, resetDemo, acceptMission, withdrawMission } = useAuth();
  const { play } = useSound();

  const [selectedId, setSelectedId] = useState<MissionId | null>(() => {
    const initial = params.get('mission');
    return getMission(initial) ? (initial as MissionId) : null;
  });
  const [exploreId, setExploreId] = useState<MissionId | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [labelsOn, setLabelsOn] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const mapRef = useRef<MapHandle>(null);
  const toastTimer = useRef<number | undefined>(undefined);

  const selectedMission = getMission(selectedId) ?? null;
  const exploreMission = getMission(exploreId) ?? null;
  const accepted = useCallback((id: string) => !!user?.accepted.includes(id), [user]);

  /* ---------------- toast helper ---------------- */
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3400);
  }, []);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  /* ---------------- selection ---------------- */
  const handleSelect = useCallback(
    (id: MissionId | null) => {
      setSelectedId(id);
      setExploreId(null);
      play('select');
      setParams(id ? { mission: id } : {}, { replace: true });
    },
    [play, setParams],
  );

  const handleOpenMission = useCallback(
    (id: string) => {
      if (!getMission(id)) return;
      setProfileOpen(false);
      handleSelect(id as MissionId);
    },
    [handleSelect],
  );

  /* ---------------- escape key ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (exploreId) setExploreId(null);
      else if (profileOpen) setProfileOpen(false);
      else if (selectedId) handleSelect(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exploreId, profileOpen, selectedId, handleSelect]);

  /* ---------------- registration (demo) ---------------- */
  const handleRegister = useCallback(
    (m: Mission) => {
      if (!ready) return;
      if (!user) {
        play('click');
        navigate(`/access?next=${encodeURIComponent(`/world?mission=${m.id}`)}`);
        return;
      }
      if (user.accepted.includes(m.id)) {
        withdrawMission(m.id);
        play('click');
        showToast(`${m.shortName} removed from your saved events.`);
      } else {
        acceptMission(m.id);
        play('confirm');
        showToast(`${m.shortName} saved to your demo profile. This browser only.`);
      }
    },
    [acceptMission, navigate, play, ready, showToast, user, withdrawMission],
  );

  const handleSignOut = useCallback(() => {
    signOut();
    setProfileOpen(false);
    play('click');
    showToast('Demo session ended. You are browsing as a guest.');
  }, [play, showToast, signOut]);

  const handleResetDemo = useCallback(() => {
    resetDemo();
    setProfileOpen(false);
    setSelectedId(null);
    setParams({}, { replace: true });
    play('click');
    showToast('All demo data was cleared from this browser.');
  }, [play, resetDemo, setParams, showToast]);

  /* ---------------- explore ---------------- */
  const handleExplore = useCallback(
    (m: Mission) => {
      setExploreId(m.id);
      play('open');
    },
    [play],
  );

  const handleQuickSelect = useCallback(
    (id: MissionId) => {
      if (id === selectedId) handleSelect(null);
      else handleSelect(id);
    },
    [handleSelect, selectedId],
  );

  const profileLabel = useMemo(() => (user ? user.name.split(/\s+/)[0] : 'GUEST'), [user]);
  const acceptedCount = user?.accepted.length ?? 0;

  return (
    <div className="relative h-[100svh] w-full select-none overflow-hidden bg-ink text-cream">
      {/* ---------------- interactive map ---------------- */}
      <MapViewport
        ref={mapRef}
        selectedId={selectedId}
        onSelect={handleSelect}
        labelsOn={labelsOn}
        panelOpen={!!selectedMission}
      />

      {/* film grain + vignette */}
      <div className="grain pointer-events-none absolute inset-0 z-20 overflow-hidden" />

      {/* ---------------- top HUD ---------------- */}
      <header
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 z-50 flex items-start justify-between gap-3 px-3 py-3 transition-[padding] duration-700 ease-cinema md:px-5 md:py-4',
          selectedMission ? 'md:pr-[476px]' : 'md:pr-5',
        )}
      >
        <div className="pointer-events-auto flex items-center gap-3 rounded-md border border-cream/10 bg-[#0a0f1e]/60 px-3 py-2 backdrop-blur-md">
          <Link to="/" aria-label="DATAVISTA landing" data-cursor="LANDING" className="text-cream">
            <Logo />
          </Link>
          <span className="hidden h-4 w-px bg-cream/20 md:block" />
          <span className="t-mono-sm hidden text-cream/60 md:block">VISTA BAY · EVENT MAP</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2">
          <button
            type="button"
            onClick={() => {
              setLabelsOn((v) => !v);
              play('click');
            }}
            aria-pressed={labelsOn}
            data-cursor={labelsOn ? 'HIDE LABELS' : 'SHOW LABELS'}
            className="hidden items-center gap-2 rounded-lg border border-cream/12 bg-ink/55 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-cream/70 backdrop-blur-md transition-colors hover:text-cream md:inline-flex"
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', labelsOn ? 'bg-turquoise' : 'bg-cream/30')} />
            LABELS {labelsOn ? 'ON' : 'OFF'}
          </button>

          <div className="rounded-lg border border-cream/12 bg-ink/55 px-1 py-1 backdrop-blur-md">
            <SoundToggle className="!px-2 !py-1.5" />
          </div>

          <button
            type="button"
            onClick={() => {
              setProfileOpen(true);
              play('open');
            }}
            aria-label="Open account panel"
            aria-expanded={profileOpen}
            data-cursor="PROFILE"
            className="flex items-center gap-2.5 rounded-full border border-cream/15 bg-ink/60 py-1 pl-1 pr-3 text-left backdrop-blur-md transition-colors hover:border-peach/70"
          >
            <span className="relative grid h-8 w-8 place-items-center rounded-full bg-gradient-to-b from-sunset to-magenta font-display text-[11px] text-cream">
              {user ? initialsOf(user.name) : '?'}
              {acceptedCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-turquoise px-1 font-mono text-[9px] font-semibold text-ink">
                  {acceptedCount}
                </span>
              )}
            </span>
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="t-mono-sm !tracking-[0.18em] text-cream">{profileLabel}</span>
              <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-cream/45">{user ? 'DEMO PROFILE' : 'GUEST'}</span>
            </span>
          </button>
        </div>
      </header>

      {/* ---------------- destination quick bar ---------------- */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-[88px] z-30 flex justify-center px-3 transition-all duration-700 ease-cinema md:bottom-5',
          selectedMission ? 'md:pr-[472px]' : 'md:pr-0',
        )}
      >
        <div className="no-scrollbar pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-cream/15 bg-ink/70 p-1 backdrop-blur-md">
          <span className="t-mono-sm hidden shrink-0 pl-3 pr-2 text-cream/40 lg:block">DESTINATIONS</span>
          {MISSIONS.map((m) => {
            const on = m.id === selectedId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleQuickSelect(m.id)}
                aria-pressed={on}
                data-cursor={m.shortName.toUpperCase()}
                className={cn(
                  'flex shrink-0 items-center gap-2 rounded-full px-3 py-2 font-condensed text-[11px] font-medium uppercase tracking-[0.16em] transition-colors duration-300',
                  on ? 'text-ink' : 'text-cream/75 hover:bg-cream/10 hover:text-cream',
                )}
                style={on ? { background: m.accent } : undefined}
              >
                <span className={cn('font-mono text-[9px]', on ? 'text-ink/70' : 'text-cream/45')}>{m.number}</span>
                {m.shortName}
                {user?.accepted.includes(m.id) && (
                  <span className={cn('h-1.5 w-1.5 rounded-full', on ? 'bg-ink/70' : 'bg-turquoise')} aria-label="Marked" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------------- mission briefing ---------------- */}
      <MissionPanel
        mission={selectedMission}
        accepted={!!selectedMission && accepted(selectedMission.id)}
        isGuest={!user}
        onClose={() => handleSelect(null)}
        onExplore={handleExplore}
        onRegister={handleRegister}
      />

      {/* ---------------- explore modal ---------------- */}
      <ExploreModal
        mission={exploreMission}
        accepted={!!exploreMission && accepted(exploreMission.id)}
        onClose={() => setExploreId(null)}
        onRegister={handleRegister}
      />

      {/* ---------------- profile panel ---------------- */}
      <ProfilePanel
        open={profileOpen}
        user={user}
        onClose={() => setProfileOpen(false)}
        onSignOut={handleSignOut}
        onResetDemo={handleResetDemo}
        onWithdraw={(id) => {
          withdrawMission(id);
          play('click');
          showToast('Event removed from your saved events.');
        }}
        onOpenMission={handleOpenMission}
      />

      {/* ---------------- toast ---------------- */}
      <div
        aria-live="polite"
        className={cn(
          'pointer-events-none absolute left-1/2 top-[124px] z-[70] w-[min(92vw,460px)] -translate-x-1/2 transition-all duration-500 ease-cinema',
          toast ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0',
        )}
      >
        {toast && (
          <div className="hud-panel flex items-center gap-3 rounded-lg border-t-2 border-t-turquoise px-4 py-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-turquoise/20 font-mono text-[11px] text-turquoise">✓</span>
            <span className="text-sm font-light leading-snug tracking-wide text-cream/90">{toast}</span>
          </div>
        )}
      </div>

    </div>
  );
}
