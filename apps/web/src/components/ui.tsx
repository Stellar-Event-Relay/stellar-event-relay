'use client';

import { AlertCircle, Check, Copy, Loader2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { humanize } from '@/lib/format';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    'bg-signal-400 text-ink-950 hover:bg-signal-300 disabled:bg-signal-400/50 disabled:text-ink-950/60',
  secondary:
    'border border-line-bright bg-white/[0.03] text-mist-200 hover:border-mist-600 hover:text-mist-50 disabled:opacity-50',
  ghost: 'text-mist-400 hover:bg-white/[0.04] hover:text-mist-50 disabled:opacity-50',
  danger:
    'border border-red-400/30 bg-red-400/[0.07] text-red-200 hover:border-red-400/50 hover:bg-red-400/[0.12] disabled:opacity-50',
};

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md';
  loading?: boolean;
}

export function Button({
  className,
  variant = 'secondary',
  size = 'md',
  loading = false,
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal-400/40 disabled:cursor-not-allowed',
        size === 'sm' ? 'h-8 px-2.5 text-[11.5px]' : 'h-9 px-3.5 text-[12.5px]',
        buttonVariants[variant],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" /> : null}
      {children}
    </button>
  );
}

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn('rounded-xl border border-line bg-ink-900/60', className)}>{children}</div>
  );
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
      <div>
        <h2 className="text-[13.5px] font-semibold text-mist-50">{title}</h2>
        {description ? <p className="mt-0.5 text-[11.5px] text-mist-500">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Label({
  children,
  htmlFor,
  hint,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  hint?: string;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[11px] font-medium text-mist-300">
        {children}
      </label>
      {hint ? <span className="text-[10px] text-mist-600">{hint}</span> : null}
    </div>
  );
}

const fieldClass =
  'w-full rounded-lg border border-line-bright bg-ink-950/70 px-3 py-2 text-[12.5px] text-mist-50 placeholder:text-mist-600 focus:border-signal-400/50 focus:outline-none focus:ring-2 focus:ring-signal-400/10 disabled:opacity-60';

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldClass, 'h-9', className)} {...props} />;
}

export function Textarea({
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldClass, 'min-h-20 resize-y', className)} {...props} />;
}

export function Select({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(fieldClass, 'h-9 appearance-none', className)} {...props}>
      {children}
    </select>
  );
}

const statusTone: Record<string, string> = {
  active: 'border-signal-400/30 bg-signal-400/[0.08] text-signal-300',
  paused: 'border-line-bright bg-white/[0.04] text-mist-400',
  pending: 'border-line-bright bg-white/[0.03] text-mist-300',
  delivering: 'border-amber-400/30 bg-amber-400/[0.07] text-amber-400',
  retrying: 'border-violet-400/30 bg-violet-400/[0.07] text-violet-400',
  succeeded: 'border-signal-400/30 bg-signal-400/[0.08] text-signal-300',
  dead: 'border-red-400/30 bg-red-400/[0.07] text-red-300',
  http_error: 'border-red-400/30 bg-red-400/[0.07] text-red-300',
  timeout: 'border-amber-400/30 bg-amber-400/[0.07] text-amber-400',
  network_error: 'border-amber-400/30 bg-amber-400/[0.07] text-amber-400',
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[10px]',
        statusTone[status] ?? 'border-line-bright bg-white/[0.03] text-mist-300',
        className,
      )}
    >
      <span
        className={cn(
          'size-1 rounded-full bg-current',
          status === 'delivering' || status === 'retrying' ? 'animate-pulse' : '',
        )}
      />
      {humanize(status)}
    </span>
  );
}

export function CopyButton({
  value,
  label = 'Copy',
  className,
}: {
  value: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        'inline-flex items-center gap-1 rounded-md border border-line px-1.5 py-1 text-[10px] text-mist-500 transition-colors hover:border-line-bright hover:text-mist-200',
        className,
      )}
      aria-label={copied ? 'Copied' : label}
    >
      {copied ? <Check className="size-3 text-signal-400" /> : <Copy className="size-3" />}
      {copied ? 'Copied' : label}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-4 animate-spin text-mist-500', className)} />;
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div className="mb-3 grid size-9 place-items-center rounded-lg border border-line bg-ink-950 text-mist-600">
        <AlertCircle className="size-4" />
      </div>
      <p className="text-[13px] font-medium text-mist-200">{title}</p>
      <p className="mt-1 max-w-sm text-[11.5px] leading-5 text-mist-500">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-red-400/25 bg-red-400/[0.05] px-3 py-2.5 text-[11.5px] leading-5 text-red-200">
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
      {message}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-ink-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={cn(
          'flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-line-bright bg-ink-900 shadow-2xl sm:rounded-2xl',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[14px] font-semibold text-mist-50">{title}</h2>
            {description ? (
              <p className="mt-1 text-[11.5px] leading-5 text-mist-500">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-7 shrink-0 place-items-center rounded-md text-mist-500 hover:bg-white/[0.05] hover:text-mist-50"
            aria-label="Close"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow ? (
          <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-signal-400">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em] text-mist-50">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-6 text-mist-500">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
