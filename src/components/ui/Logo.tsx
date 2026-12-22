import { cn } from '../../lib/utils';

interface LogoProps {
  className?: string;
  mark?: boolean;
}

/** Compact DATAVISTA wordmark used in HUD headers. */
export function Logo({ className, mark = true }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      {mark && (
        <span className="relative grid h-6 w-6 place-items-center overflow-hidden rounded-[5px] bg-gradient-to-b from-[#ffe27a] via-[#ff5f7e] to-[#6f3bb0] shadow-[0_2px_0_#1a0912]">
          <span
            className="font-wordmark text-[13px] font-black leading-none text-cream"
            style={{ WebkitTextStroke: '0.6px #1a0912', transform: 'translateY(0.5px)' }}
          >
            D
          </span>
        </span>
      )}
      <span
        className="font-wordmark text-[17px] font-black uppercase leading-none tracking-[0.06em] text-current"
        style={{ textShadow: '0.06em 0.08em 0 rgba(10, 4, 10, 0.65)' }}
      >
        DATAVISTA
      </span>
    </span>
  );
}
