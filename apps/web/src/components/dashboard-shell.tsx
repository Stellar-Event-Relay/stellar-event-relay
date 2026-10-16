'use client';

import {
  BookOpen,
  Gauge,
  KeyRound,
  LogOut,
  Menu,
  Radio,
  ScrollText,
  Send,
  Skull,
  Webhook,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Logo } from '@/components/logo';
import { Button } from '@/components/ui';
import { useAuth } from '@/components/providers';
import { cn } from '@/lib/cn';

const navigation = [
  { href: '/dashboard', label: 'Overview', icon: Gauge },
  { href: '/dashboard/endpoints', label: 'Endpoints', icon: Webhook },
  { href: '/dashboard/events', label: 'Events', icon: Radio },
  { href: '/dashboard/deliveries', label: 'Deliveries', icon: Send },
  { href: '/dashboard/dead-letters', label: 'Dead letters', icon: Skull },
  { href: '/dashboard/audit', label: 'Audit log', icon: ScrollText },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-col gap-0.5">
      {navigation.map((item) => {
        const active =
          item.href === '/dashboard' ? pathname === '/dashboard' : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12.5px] transition-colors',
              active
                ? 'bg-white/[0.055] text-mist-50'
                : 'text-mist-500 hover:bg-white/[0.03] hover:text-mist-200',
            )}
          >
            <Icon
              className={cn(
                'size-4 transition-colors',
                active ? 'text-signal-300' : 'text-mist-600 group-hover:text-mist-400',
              )}
            />
            {item.label}
            {active ? <span className="ml-auto size-1 rounded-full bg-signal-400" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { tenant, signOut } = useAuth();

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 py-5">
        <Link href="/" aria-label="Stellar Event Relay home">
          <Logo />
        </Link>
      </div>

      <div className="mx-3 mb-4 rounded-lg border border-line bg-ink-950/60 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-md bg-signal-400/10 text-signal-300">
            <KeyRound className="size-3" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11.5px] font-medium text-mist-200">
              {tenant?.name ?? 'Tenant'}
            </p>
            <p className="truncate font-mono text-[9.5px] text-mist-600">
              {tenant?.apiKeyPrefix}••••••
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3">
        <p className="mb-2 px-2.5 text-[9.5px] font-medium uppercase tracking-[0.14em] text-mist-600">
          Console
        </p>
        <NavLinks onNavigate={onNavigate} />
      </div>

      <div className="space-y-1 border-t border-line p-3">
        <a
          href="https://github.com/OluRemiFour/stellar-event-relay#readme"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] text-mist-500 transition-colors hover:bg-white/[0.03] hover:text-mist-200"
        >
          <BookOpen className="size-4 text-mist-600" />
          Documentation
        </a>
        <button
          type="button"
          onClick={signOut}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[12px] text-mist-500 transition-colors hover:bg-white/[0.03] hover:text-red-200"
        >
          <LogOut className="size-4 text-mist-600" />
          Sign out
        </button>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-ink-950">
      <aside className="fixed inset-y-0 left-0 hidden w-60 border-r border-line bg-ink-900/40 lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-64 border-r border-line bg-ink-900">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 grid size-8 place-items-center rounded-md text-mist-500 hover:bg-white/[0.05] hover:text-mist-50"
              aria-label="Close menu"
            >
              <X className="size-4" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-line bg-ink-950/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-4" />
            </Button>
            <Link href="/" className="lg:hidden">
              <Logo compact />
            </Link>
            <span className="hidden items-center gap-2 text-[10.5px] font-medium uppercase tracking-[0.14em] text-mist-600 sm:flex">
              <span className="dot-pulse size-1.5 rounded-full bg-signal-400" />
              Relay console
            </span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="http://127.0.0.1:3001/docs"
              target="_blank"
              rel="noreferrer"
              className="hidden text-[11px] text-mist-500 transition-colors hover:text-mist-200 sm:block"
            >
              API reference
            </a>
            <span className="rounded-md border border-line px-2 py-1 font-mono text-[9.5px] uppercase tracking-wide text-mist-500">
              testnet
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
