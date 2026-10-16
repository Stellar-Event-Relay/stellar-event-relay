import { cn } from '@/lib/cn';

export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="relative grid size-8 place-items-center rounded-[10px] border border-signal-400/25 bg-signal-400/10 text-signal-300">
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" aria-hidden="true">
          <path
            d="M4.5 8.5h9a4 4 0 0 1 0 8h-4"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M7.5 12.5h7"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.45"
          />
          <circle cx="18.5" cy="8.5" r="1.75" fill="currentColor" />
        </svg>
      </span>
      {compact ? null : (
        <span className="text-[13.5px] font-semibold tracking-tight text-mist-50">
          Stellar Event Relay
        </span>
      )}
    </span>
  );
}
