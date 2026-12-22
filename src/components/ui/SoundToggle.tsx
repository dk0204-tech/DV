import { useSound } from '../../context/SoundContext';
import { cn } from '../../lib/utils';

interface SoundToggleProps {
  className?: string;
  tone?: 'light' | 'dark';
}

/** Explicit sound control. Sound is muted by default and the choice persists. */
export function SoundToggle({ className, tone = 'light' }: SoundToggleProps) {
  const { enabled, toggle, play } = useSound();
  const light = tone === 'light';
  return (
    <button
      type="button"
      onClick={() => {
        toggle();
        play('click');
      }}
      aria-pressed={enabled}
      aria-label={enabled ? 'Turn ambient sound off' : 'Turn ambient sound on'}
      data-cursor={enabled ? 'MUTE' : 'SOUND'}
      className={cn(
        'group inline-flex items-center gap-2.5 px-2 py-1.5 transition-colors',
        light ? 'text-cream/80 hover:text-cream' : 'text-burgundy/80 hover:text-burgundy',
        className,
      )}
    >
      <span className="flex h-3.5 items-end gap-[3px]" aria-hidden="true">
        {[0.45, 1, 0.7, 0.95, 0.55].map((h, i) => (
          <span
            key={i}
            className={cn(
              'w-[2px] origin-bottom rounded-full transition-all duration-500',
              light ? 'bg-current' : 'bg-current',
            )}
            style={{
              height: `${enabled ? h * 100 : 22}%`,
              animation: enabled ? `sound-bar 1.1s ease-in-out ${i * 0.12}s infinite alternate` : 'none',
            }}
          />
        ))}
      </span>
      <span className="t-mono-sm whitespace-nowrap">{enabled ? 'SOUND ON' : 'SOUND OFF'}</span>
      <style>{`@keyframes sound-bar { from { transform: scaleY(0.35); } to { transform: scaleY(1); } }`}</style>
    </button>
  );
}
