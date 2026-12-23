import { useCallback, useEffect, useRef } from 'react';
import { MISSIONS, type Mission, type MissionId } from '../../data/events';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { cn } from '../../lib/utils';

interface EventDirectoryProps {
  open: boolean;
  filter: MissionId | null;
  selectedId: MissionId | null;
  acceptedIds: string[];
  onClose: () => void;
  onSelect: (m: Mission) => void;
}

/** Accessible, non-3D event list inside /world. Works with or without WebGL. */
export function EventDirectory({ open, filter, selectedId, acceptedIds, onClose, onSelect }: EventDirectoryProps) {
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const handleClose = useCallback(() => onClose(), [onClose]);
  useFocusTrap(open, panelRef, closeRef, handleClose);

  useEffect(() => {
    if (panelRef.current) panelRef.current.inert = !open;
  }, [open]);

  const list = filter ? MISSIONS.filter((m) => m.id === filter) : MISSIONS;
  const activeMission = filter ? MISSIONS.find((m) => m.id === filter) : null;

  return (
    <>
      {/* mobile backdrop */}
      <button
        type="button"
        aria-label="Close event list"
        tabIndex={-1}
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-[43] bg-ink/40 backdrop-blur-[1px] transition-opacity duration-500 md:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        ref={panelRef}
        id="event-directory"
        role="dialog"
        aria-modal="true"
        aria-label="Event directory"
        aria-hidden={!open}
        className={cn(
          'hud-panel fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-[44] flex max-h-[62svh] flex-col overflow-hidden rounded-lg shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] transition-transform duration-700 ease-cinema',
          'md:inset-x-auto md:bottom-auto md:left-5 md:top-[76px] md:max-h-[calc(100svh-112px)] md:w-[374px] md:rounded-sm',
          open ? 'translate-y-0 md:translate-x-0' : 'translate-y-[110%] md:-translate-x-[115%] md:translate-y-0',
        )}
      >
        <div className="flex items-start justify-between gap-3 border-b border-cream/10 px-5 py-4">
          <div className="min-w-0">
            <div className="t-mono-sm text-amber/90">VISTA BAY · FIND AN EVENT</div>
            <div className="t-display mt-1 text-2xl leading-none text-cream">EVENT DIRECTORY</div>
            <div className="t-mono-sm mt-2 text-cream/45">
              {activeMission ? `CATEGORY · ${activeMission.name}` : 'ALL CATEGORIES · 4 DESTINATIONS'}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close event list"
            data-cursor="CLOSE"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-cream/25 text-cream/85 transition-colors hover:border-amber hover:text-amber"
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="thin-scrollbar flex-1 overflow-y-auto overscroll-contain">
          <ul>
            {list.map((m) => {
              const accepted = acceptedIds.includes(m.id);
              const on = selectedId === m.id;
              return (
                <li key={m.id} className="border-b border-cream/10 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onSelect(m)}
                    data-cursor="OPEN EVENT"
                    aria-label={`Open briefing for ${m.name}, ${m.category}, at ${m.locationLabel}`}
                    className={cn(
                      'group flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors hover:bg-cream/[0.05]',
                      on && 'bg-cream/[0.06]',
                    )}
                  >
                    <span className="mt-1 w-1 shrink-0 self-stretch rounded-full" style={{ background: m.accent }} aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono text-[10px] font-semibold tracking-[0.18em]" style={{ color: m.accent }}>
                          {m.number}
                        </span>
                        <span className="t-condensed text-[13px] tracking-[0.14em] text-cream">{m.name}</span>
                        {accepted && (
                          <span className="rounded-sm border border-amber/50 bg-amber/10 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.16em] text-amber">
                            SAVED
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.14em] text-cream/50">
                        {m.category} · {m.district}
                      </span>
                      <span className="mt-1.5 block text-xs font-light leading-relaxed tracking-wide text-cream/75">
                        {m.locationLabel}
                      </span>
                      <span className="mt-0.5 block font-mono text-[9px] uppercase tracking-[0.12em] text-cream/40">
                        {m.date} · {m.time}
                      </span>
                    </span>
                    <span
                      className="mt-1 shrink-0 font-mono text-[9px] uppercase tracking-[0.18em] text-cream/40 transition-colors group-hover:text-amber"
                      aria-hidden="true"
                    >
                      OPEN →
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="shrink-0 border-t border-cream/10 bg-ink/50 px-5 py-3">
          <p className="t-mono-sm text-[9px] leading-relaxed text-cream/40">
            SELECT AN EVENT TO OPEN ITS BRIEFING AND CITY ROUTE. EVERY DESTINATION STAYS AVAILABLE WITHOUT WEBGL.
          </p>
        </div>
      </aside>
    </>
  );
}
