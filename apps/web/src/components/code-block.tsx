import { cn } from '@/lib/cn';

interface CodeBlockProps {
  label: string;
  code: string;
  className?: string;
}

export function CodeBlock({ label, code, className }: CodeBlockProps) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-line bg-ink-950', className)}>
      <div className="flex items-center justify-between border-b border-line/80 bg-white/[0.02] px-4 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="size-2 rounded-full bg-white/10" />
          <span className="size-2 rounded-full bg-white/10" />
          <span className="size-2 rounded-full bg-white/10" />
        </div>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-mist-600">
          {label}
        </span>
        <span className="w-8" />
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-[1.75] text-mist-300">
        <code>{code}</code>
      </pre>
    </div>
  );
}
