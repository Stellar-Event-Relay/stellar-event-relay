import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { GithubIcon } from './github-icon';
import { Logo } from './logo';

const nav = [
  { href: '#how-it-works', label: 'How it works' },
  { href: '#delivery', label: 'Delivery' },
  { href: '#sdk', label: 'SDK' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-950/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" aria-label="Stellar Event Relay home">
          <Logo />
        </Link>

        <nav className="hidden items-center gap-7 text-[12.5px] text-mist-400 md:flex">
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="transition-colors hover:text-mist-50">
              {item.label}
            </a>
          ))}
          <a
            href="https://github.com/OluRemiFour/stellar-event-relay"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-mist-50"
          >
            <GithubIcon className="size-3.5" />
            GitHub
          </a>
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 text-[11px] font-medium tracking-wide text-mist-500 lg:flex">
            <span className="dot-pulse size-1.5 rounded-full bg-signal-400" />
            TESTNET
          </span>
          <Link
            href="/dashboard"
            className="group inline-flex items-center gap-1.5 rounded-lg border border-signal-400/30 bg-signal-400/10 px-3.5 py-2 text-[12.5px] font-medium text-signal-200 transition-colors hover:border-signal-400/50 hover:bg-signal-400/15"
          >
            Open console
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
