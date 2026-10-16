import Link from 'next/link';
import { GithubIcon } from './github-icon';
import { Logo } from './logo';

const columns = [
  {
    title: 'Product',
    links: [
      { label: 'Console', href: '/dashboard' },
      { label: 'Delivery semantics', href: '#delivery' },
      { label: 'SDK quickstart', href: '#sdk' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Documentation', href: 'https://github.com/OluRemiFour/stellar-event-relay#readme' },
      { label: 'API reference', href: 'http://localhost:3001/docs' },
      {
        label: 'Deployment',
        href: 'https://github.com/OluRemiFour/stellar-event-relay#self-hosting',
      },
    ],
  },
  {
    title: 'Project',
    links: [
      { label: 'GitHub', href: 'https://github.com/OluRemiFour/stellar-event-relay' },
      { label: 'Issues', href: 'https://github.com/OluRemiFour/stellar-event-relay/issues' },
      {
        label: 'MIT license',
        href: 'https://github.com/OluRemiFour/stellar-event-relay/blob/main/LICENSE',
      },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-white/[0.06] bg-ink-950">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Link href="/" aria-label="Stellar Event Relay home">
              <Logo />
            </Link>
            <p className="mt-4 max-w-xs text-[13px] leading-6 text-mist-500">
              Webhook infrastructure for teams building on Stellar. Run it yourself, keep the
              receipts.
            </p>
            <a
              href="https://github.com/OluRemiFour/stellar-event-relay"
              className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-[12px] text-mist-300 transition-colors hover:border-line-bright hover:text-mist-50"
            >
              <GithubIcon className="size-3.5" />
              Star on GitHub
            </a>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-mist-600">
                {column.title}
              </h3>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="text-[13px] text-mist-400 transition-colors hover:text-mist-50"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-white/[0.06] pt-6 text-[11.5px] text-mist-600 sm:flex-row sm:items-center sm:justify-between">
          <p>MIT licensed. Built for the Stellar ecosystem.</p>
          <p className="font-mono tracking-tight">
            <span className="text-signal-400">●</span> testnet only · mainnet on the roadmap
          </p>
        </div>
      </div>
    </footer>
  );
}
