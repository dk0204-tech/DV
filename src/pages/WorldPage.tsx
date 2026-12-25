import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getMission, MISSIONS, type Mission, type MissionId } from '../data/events';
import { useAuth } from '../context/AuthContext';
import { useSound } from '../context/SoundContext';
import { cn } from '../lib/utils';
import { Logo } from '../components/ui/Logo';
import { SoundToggle } from '../components/ui/SoundToggle';
import { MapViewport, type MapHandle } from '../components/world/MapViewport';
import { EnvironmentControl } from '../components/world/EnvironmentControl';
import { SoundtrackControl } from '../components/world/SoundtrackControl';
import { DEFAULT_HOUR, phaseForHour, type DayPhase, type EnvMode } from '../engine/worldMap/environment';
import type { WeatherType } from '../engine/worldMap/weather';
import { MissionPanel } from '../components/world/MissionPanel';
import { EventDirectory } from '../components/world/EventDirectory';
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
  const [categoryFilter, setCategoryFilter] = useState<MissionId | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  /* ---------------- world time + weather (engine owns the clock; React mirrors it) ---------------- */
  const [envMode, setEnvMode] = useState<EnvMode>('auto');
  const [weather, setWeather] = useState<WeatherType>('clear');
  const [envClock, setEnvClock] = useState<{ hour: number; phase: DayPhase }>(() => ({ hour: DEFAULT_HOUR, phase: phaseForHour(DEFAULT_HOUR) }));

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
      setListOpen(false);
      if (id) setCategoryFilter((f) => (f && f !== id ? null : f));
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
      else if (listOpen) setListOpen(false);
      else if (selectedId) handleSelect(null);
      else if (categoryFilter) setCategoryFilter(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [exploreId, profileOpen, listOpen, selectedId, categoryFilter, handleSelect]);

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

  const handleEnvironmentReport = useCallback((hour: number, phase: DayPhase) => {
    setEnvClock((prev) => (prev.phase === phase && Math.abs(prev.hour - hour) < 0.04 ? prev : { hour, phase }));
  }, []);

  const handleEnvHourChange = useCallback((hour: number) => {
    setEnvMode('manual');
    setEnvClock({ hour, phase: phaseForHour(hour) });
  }, []);

  const handleFilter = useCallback(
    (id: MissionId | null) => {
      setCategoryFilter((prev) => (prev === id ? null : id));
      if (id && selectedId && selectedId !== id) handleSelect(null);
      play('select');
    },
    [handleSelect, play, selectedId],
  );

  const profileLabel = useMemo(() => (user ? user.name.split(/\s+/)[0] : 'GUEST'), [user]);
  const acceptedCount = user?.accepted.length ?? 0;

  return (
    <div className="relative h-[100svh] w-full overflow-hidden bg-ink text-cream">
      {/* ---------------- interactive map ---------------- */}
      <MapViewport
        ref={mapRef}
        selectedId={selectedId}
        onSelect={handleSelect}
        panelOpen={!!selectedMission}
        filter={categoryFilter}
        envMode={envMode}
        envHour={envClock.hour}
        weather={weather}
        onEnvironment={handleEnvironmentReport}
      />

      {/* ---------------- exclusive map soundtrack (authenticated sessions only) ---------------- */}
      <SoundtrackControl authenticated={!!user && ready} />

      {/* film grain + vignette */}
      <div className="grain pointer-events-none absolute inset-0 z-20 overflow-hidden" />

      {/* ---------------- top HUD ---------------- */}
      <header
        className={cn(
          'pointer-events-none absolute inset-x-0 top-0 z-50 flex items-start justify-between gap-3 px-3 py-3 transition-[padding] duration-700 ease-cinema md:px-5 md:py-4',
          selectedMission ? 'lg:pr-[468px]' : 'lg:pr-5',
        )}
      >
        <div className="pointer-events-auto flex items-center gap-3 rounded-sm border border-cream/10 bg-[#15162e]/70 px-3 py-2 backdrop-blur-md">
          <Link to="/" aria-label="DATAVISTA landing" data-cursor="LANDING" className="text-cream">
            <Logo />
          </Link>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5 md:gap-2">
          <EnvironmentControl
            mode={envMode}
            hour={envClock.hour}
            phase={envClock.phase}
            weather={weather}
            onModeChange={setEnvMode}
            onHourChange={handleEnvHourChange}
            onWeatherChange={setWeather}
          />
          <div className="rounded-sm border border-cream/12 bg-[#15162e]/70 px-1 py-1 backdrop-blur-md">
            <SoundToggle className="!px-2 !py-1.5" />
          </div>

          <button
            type="button"
            onClick={() => {
              setListOpen(false);
              setProfileOpen(true);
              play('open');
            }}
            aria-label="Open account panel"
            aria-expanded={profileOpen}
            data-cursor="PROFILE"
            className="flex items-center gap-2.5 rounded-full border border-cream/15 bg-[#15162e]/75 py-1 pl-1 pr-3 text-left backdrop-blur-md transition-colors hover:border-amber/70"
          >
            <span
              className="relative grid h-8 w-8 place-items-center rounded-full font-wordmark text-[11px] text-[#fff7ea]"
              style={{ background: 'linear-gradient(180deg, #4c5fca 0%, #813dbb 30%, #cc46a0 55%, #f76685 75%, #ffa948 100%)' }}
            >
              {user ? initialsOf(user.name) : '?'}
              {acceptedCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber px-1 font-mono text-[9px] font-semibold text-ink">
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

      {/* ---------------- category navigation dock ---------------- */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 flex justify-center px-3 transition-all duration-700 ease-cinema md:bottom-5',
          selectedMission ? 'lg:pr-[464px]' : 'lg:pr-0',
          listOpen && 'opacity-0',
        )}
      >
        <div
          className={cn(
            'flex max-w-full items-center gap-1 rounded-full border border-cream/15 bg-ink/80 p-1 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.85)] backdrop-blur-md',
            listOpen ? 'pointer-events-none' : 'pointer-events-auto',
          )}
        >
          <div
            role="group"
            aria-label="Filter destinations by category"
            className="no-scrollbar flex items-center gap-0.5 overflow-x-auto"
          >
            <button
              type="button"
              onClick={() => handleFilter(null)}
              aria-pressed={categoryFilter === null}
              data-cursor="ALL EVENTS"
              className={cn(
                'flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 font-condensed text-[11px] font-medium uppercase tracking-[0.16em] transition-colors duration-300',
                categoryFilter === null ? 'bg-cream text-ink' : 'text-cream/70 hover:bg-cream/10 hover:text-cream',
              )}
            >
              <span className="hidden sm:inline">ALL EVENTS</span>
              <span className="sm:hidden">ALL</span>
            </button>
            {MISSIONS.map((m) => {
              const on = categoryFilter === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleFilter(m.id)}
                  aria-pressed={on}
                  data-cursor={m.shortName.toUpperCase()}
                  className={cn(
                    'flex h-9 shrink-0 items-center gap-2 rounded-full px-3 font-condensed text-[11px] font-medium uppercase tracking-[0.16em] transition-colors duration-300',
                    on ? 'text-ink' : 'text-cream/75 hover:bg-cream/10 hover:text-cream',
                  )}
                  style={on ? { background: m.accent } : undefined}
                >
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full', on ? 'bg-ink/70' : '')}
                    style={on ? undefined : { background: m.accent }}
                    aria-hidden="true"
                  />
                  {m.shortName}
                  {user?.accepted.includes(m.id) && (
                    <span className={cn('h-1.5 w-1.5 rounded-full', on ? 'bg-ink/70' : 'bg-amber')} aria-label="Saved" />
                  )}
                </button>
              );
            })}
          </div>
          <span className="mx-0.5 hidden h-5 w-px shrink-0 bg-cream/15 sm:block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              if (listOpen) {
                setListOpen(false);
                play('click');
                return;
              }
              setProfileOpen(false);
              setListOpen(true);
              play('open');
            }}
            aria-expanded={listOpen}
            aria-controls="event-directory"
            data-cursor="EVENT LIST"
            className={cn(
              'flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 font-condensed text-[11px] font-medium uppercase tracking-[0.16em] transition-colors duration-300',
              listOpen
                ? 'border-cream bg-cream text-ink'
                : 'border-cream/20 text-cream/80 hover:border-amber/70 hover:text-amber',
            )}
          >
            <svg width="12" height="10" viewBox="0 0 12 10" fill="none" aria-hidden="true">
              <path d="M1 1.5h10M1 5h10M1 8.5h10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
            <span className="hidden sm:inline">EVENT LIST</span>
            <span className="sm:hidden">LIST</span>
          </button>
        </div>
      </div>

      {/* ---------------- accessible event list ---------------- */}
      <EventDirectory
        open={listOpen}
        filter={categoryFilter}
        selectedId={selectedId}
        acceptedIds={user?.accepted ?? []}
        onClose={() => setListOpen(false)}
        onSelect={(m) => handleSelect(m.id)}
      />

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
          <div className="hud-panel flex items-center gap-3 rounded-sm border-l-2 border-l-amber px-4 py-3">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-amber/20 font-mono text-[11px] text-amber">✓</span>
            <span className="text-sm font-light leading-snug tracking-wide text-cream/90">{toast}</span>
          </div>
        )}
      </div>
    </div>
  );
}
