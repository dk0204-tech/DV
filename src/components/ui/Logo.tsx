import { cn } from '../../lib/utils';

interface LogoProps {
  className?: string;
  mark?: boolean;
}

/** Compact DATAVISTA wordmark used in headers and panels. */
export function Logo({ className, mark = true }: LogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      {mark && (
        <span
          className="relative grid h-6 w-6 shrink-0 place-items-center overflow-hidden rounded-[3px] border border-cream/70 shadow-[0_2px_0_#1d002e]"
          style={{ background: 'linear-gradient(180deg, #4c5fca 0%, #813dbb 24%, #cc46a0 46%, #f76685 66%, #ff885f 84%, #ffa948 100%)' }}
          aria-hidden="true"
        >
          <span
            className="font-wordmark text-[10px] font-black leading-none tracking-[-0.02em] text-[#fff7ea]"
            style={{ WebkitTextStroke: '0.5px #1d002e', paintOrder: 'stroke fill' }}
          >
            DV
          </span>
        </span>
      )}
      <span
        className="font-wordmark text-[17px] font-black uppercase leading-none tracking-[0.05em] text-current"
        style={{ textShadow: '0.05em 0.07em 0 rgba(29, 0, 46, 0.7)' }}
      >
        DATAVISTA
      </span>
    </span>
  );
}
