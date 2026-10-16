import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Code2,
  Database,
  Fingerprint,
  KeyRound,
  Layers,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Webhook,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { CodeBlock } from '@/components/code-block';
import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

const facts = [
  { value: '2', label: 'event sources', detail: 'Horizon + Soroban' },
  { value: '0', label: 'brokers to run', detail: 'Postgres is the queue' },
  { value: '5', label: 'retry windows', detail: 'exponential by default' },
  { value: '1', label: 'signing scheme', detail: 'HMAC-SHA256' },
];

const features: {
  icon: LucideIcon;
  title: string;
  body: string;
  span: string;
  visual?: 'outbox' | 'signature' | 'stack';
}[] = [
  {
    icon: Database,
    title: 'Reliable by construction',
    body: 'Matched events and their deliveries commit in one Postgres transaction. A FOR UPDATE SKIP LOCKED worker drains the outbox — no Redis, Kafka, or sidecar to operate.',
    span: 'md:col-span-4',
    visual: 'outbox',
  },
  {
    icon: RefreshCw,
    title: 'Replay is a first-class verb',
    body: 'Resend any delivery as a new generation. The uniqueness key stops accidental duplicates while every attempt stays auditable.',
    span: 'md:col-span-2',
  },
  {
    icon: Fingerprint,
    title: 'Verify every byte',
    body: 'Stripe-style HMAC-SHA256 over the timestamp and raw request body. Verify with the SDK or in roughly twenty lines of your own code.',
    span: 'md:col-span-2',
    visual: 'signature',
  },
  {
    icon: Zap,
    title: 'Operate it like production',
    body: 'Readiness probes, attempt history, captured response bodies, dead letters, secret rotation, and audit logs. The console tells you what broke and why.',
    span: 'md:col-span-4',
  },
  {
    icon: KeyRound,
    title: 'One relay, many tenants',
    body: 'Hashed API keys, tenant-scoped queries, encrypted endpoint secrets, and a separate admin provisioning path. Tenants never see each other.',
    span: 'md:col-span-3',
  },
  {
    icon: Layers,
    title: 'Native to the Stellar stack',
    body: 'Horizon payments and Soroban contract events share one envelope, one retry policy, and one delivery trail. Testnet today; the model is ready for mainnet.',
    span: 'md:col-span-3',
  },
];

const steps = [
  {
    number: '01',
    title: 'Subscribe',
    body: 'Create an endpoint and filter by account, asset, contract, or event name. Each subscription is tenant-scoped and independently enabled.',
    icon: Radio,
  },
  {
    number: '02',
    title: 'Relay',
    body: 'The ingester polls Horizon and Soroban RPC, normalizes matches into one envelope, and writes the event with its deliveries transactionally.',
    icon: Webhook,
  },
  {
    number: '03',
    title: 'Deliver',
    body: 'A worker signs the raw JSON, POSTs it with an idempotency ID, records the attempt, and backs off or dead-letters on failure.',
    icon: ShieldCheck,
  },
];

const states = [
  { label: 'pending', tone: 'text-mist-300 border-line-bright bg-white/[0.03]' },
  { label: 'delivering', tone: 'text-amber-400 border-amber-400/30 bg-amber-400/[0.07]' },
  { label: 'retrying', tone: 'text-violet-400 border-violet-400/30 bg-violet-400/[0.07]' },
  { label: 'succeeded', tone: 'text-signal-300 border-signal-400/30 bg-signal-400/[0.08]' },
  { label: 'dead', tone: 'text-red-300 border-red-400/30 bg-red-400/[0.07]' },
];

const envelope = `{
  "id": "evt_01j9p2m8w4",
  "type": "payment.received",
  "schemaVersion": 1,
  "createdAt": "2026-11-14T09:21:04.000Z",
  "data": {
    "from": "GDRXE2BQUC3AZNPVFSCEZ76NJ3WWL25Y",
    "to": "GBVNNPOFVV2YNXSQXDJPBVQYYXBBZQ",
    "amount": "25.0000000",
    "asset": { "code": "USDC", "issuer": "G..." },
    "operationType": "payment",
    "memo": null,
    "memoType": null
  },
  "provenance": {
    "network": "testnet",
    "ledger": 1234567,
    "txHash": "9f2c...e81a",
    "pagingToken": "1234567-1",
    "explorerUrl": "https://stellar.expert/explorer/testnet/tx/9f2c..."
  }
}`;

const verifySnippet = `import { verifyWebhook } from '@stellar-relay/sdk';

const result = verifyWebhook({
  payload: rawBody,
  signatureHeader: req.header('x-relay-signature') ?? '',
  secret: process.env.RELAY_SECRET!,
});

if (!result.valid) {
  return res.status(400).send('invalid signature');
}`;

const quickstart = `pnpm install
pnpm setup          # generates local secrets + admin token
pnpm db:up
pnpm db:migrate
pnpm dev`;

export default function HomePage() {
  return (
    <div className="min-h-screen bg-ink-950">
      <SiteHeader />

      <main>
        <section className="relative isolate overflow-hidden border-b border-white/[0.06]">
          <div className="pointer-events-none absolute inset-0 grid-haze" aria-hidden="true" />
          <div
            className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[880px] -translate-x-1/2 rounded-full bg-signal-500/[0.07] blur-[120px]"
            aria-hidden="true"
          />

          <div className="relative mx-auto grid max-w-7xl gap-16 px-5 pb-20 pt-20 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-28 lg:pt-24">
            <div>
              <div className="inline-flex items-center gap-2.5 rounded-full border border-line bg-white/[0.02] py-1.5 pl-2 pr-3.5 text-[10.5px] font-medium uppercase tracking-[0.16em] text-mist-400">
                <span className="dot-pulse size-1.5 rounded-full bg-signal-400" />
                Open source · testnet ready
              </div>

              <h1 className="mt-7 max-w-2xl text-[44px] font-semibold leading-[1.02] tracking-[-0.035em] text-mist-50 sm:text-6xl lg:text-[68px]">
                Stellar events,
                <br />
                delivered with{' '}
                <span className="relative inline-block text-signal-300">
                  receipts.
                  <svg
                    className="absolute -bottom-2 left-0 h-2.5 w-full text-signal-500/50"
                    viewBox="0 0 240 10"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M2 7C48 2.5 96 8 140 5.5C178 3.4 214 6 238 3.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </h1>

              <p className="mt-7 max-w-xl text-[15.5px] leading-7 text-mist-400">
                Relay turns Horizon payments and Soroban contract events into signed, replayable
                webhooks. A Postgres-native outbox, tenant isolation, and an operator-grade console
                — without adding another broker to your stack.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <Link
                  href="/dashboard"
                  className="group inline-flex h-11 items-center gap-2 rounded-lg bg-signal-400 px-5 text-[13.5px] font-semibold text-ink-950 transition-colors hover:bg-signal-300"
                >
                  Launch the console
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a
                  href="https://github.com/OluRemiFour/stellar-event-relay#readme"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-line-bright bg-white/[0.02] px-5 text-[13.5px] font-medium text-mist-200 transition-colors hover:border-mist-600 hover:text-mist-50"
                >
                  Read the docs
                  <ArrowUpRight className="size-4" />
                </a>
              </div>

              <p className="mt-5 font-mono text-[11px] tracking-tight text-mist-600">
                MIT licensed · self-hosted · no external queue required
              </p>

              <dl className="mt-12 grid max-w-xl grid-cols-2 gap-x-6 gap-y-6 border-t border-white/[0.07] pt-7 sm:grid-cols-4">
                {facts.map((fact) => (
                  <div key={fact.label}>
                    <dd className="text-2xl font-semibold tracking-tight text-mist-50">
                      {fact.value}
                    </dd>
                    <dt className="mt-0.5 text-[11px] uppercase tracking-[0.11em] text-mist-500">
                      {fact.label}
                    </dt>
                    <dd className="mt-1 text-[10.5px] text-mist-600">{fact.detail}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="relative lg:pl-6">
              <div
                className="pointer-events-none absolute -inset-10 rounded-[2.5rem] bg-signal-500/[0.06] blur-3xl"
                aria-hidden="true"
              />
              <div className="drift relative">
                <div className="absolute -right-3 -top-4 z-10 hidden items-center gap-1.5 rounded-full border border-signal-400/30 bg-ink-900/90 px-3 py-1.5 text-[10.5px] font-medium text-signal-300 shadow-xl backdrop-blur sm:flex">
                  <Check className="size-3" />
                  signature verified
                </div>

                <div className="signal-glow overflow-hidden rounded-2xl border border-line-bright panel">
                  <div className="flex items-center justify-between border-b border-line px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span className="grid size-8 place-items-center rounded-lg border border-signal-400/20 bg-signal-400/[0.08] text-signal-300">
                        <Webhook className="size-4" />
                      </span>
                      <div>
                        <p className="font-mono text-[11px] text-mist-500">delivery_01J9P2M8W4X6</p>
                        <p className="mt-0.5 text-[13px] font-medium text-mist-50">
                          payment.received
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-signal-400/25 bg-signal-400/[0.08] px-2.5 py-1 text-[10.5px] font-medium text-signal-300">
                      <span className="size-1 rounded-full bg-signal-400" />
                      succeeded
                    </span>
                  </div>

                  <div className="space-y-5 px-5 py-5">
                    <div className="grid grid-cols-[84px_1fr] gap-y-2.5 text-[11.5px]">
                      <span className="text-mist-600">endpoint</span>
                      <span className="truncate font-mono text-mist-300">
                        api.acme.dev/hooks/stellar
                      </span>
                      <span className="text-mist-600">event id</span>
                      <span className="font-mono text-mist-300">evt_01j9p2m8w4</span>
                      <span className="text-mist-600">ledger</span>
                      <span className="font-mono text-mist-300">1,234,567</span>
                    </div>

                    <div className="rounded-lg border border-line bg-ink-950/80 p-3">
                      <p className="mb-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-mist-600">
                        x-relay-signature
                      </p>
                      <p className="break-all font-mono text-[10.5px] leading-5 text-mist-400">
                        <span className="text-signal-300">t=1794204912</span>
                        <span className="text-mist-600">,</span>
                        <span className="text-signal-300">v1=</span>
                        <span className="text-mist-300">
                          8f3c1d94a7e2b650c1f0a3d8e9b742c6d5a1f8e3b9c4d7a2e6f1b8c3d9a4e7f2
                        </span>
                      </p>
                    </div>

                    <div>
                      <div className="mb-3 flex items-center justify-between">
                        <p className="text-[10.5px] uppercase tracking-[0.14em] text-mist-600">
                          attempts
                        </p>
                        <p className="font-mono text-[10px] text-mist-600">1 / 5</p>
                      </div>
                      <ol className="relative space-y-3 border-l border-line pl-4">
                        <li className="relative">
                          <span className="absolute -left-[21px] top-1 grid size-2.5 place-items-center rounded-full border border-signal-400/50 bg-ink-900">
                            <span className="size-1 rounded-full bg-signal-400" />
                          </span>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-mist-300">event matched and committed</span>
                            <span className="font-mono text-mist-600">12ms</span>
                          </div>
                        </li>
                        <li className="relative">
                          <span className="absolute -left-[21px] top-1 grid size-2.5 place-items-center rounded-full border border-signal-400/50 bg-ink-900">
                            <span className="size-1 rounded-full bg-signal-400" />
                          </span>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-mist-300">payload signed · HMAC-SHA256</span>
                            <span className="font-mono text-mist-600">4ms</span>
                          </div>
                        </li>
                        <li className="relative">
                          <span className="absolute -left-[21px] top-1 grid size-2.5 place-items-center rounded-full border border-signal-400/60 bg-signal-400/20">
                            <Check className="size-1.5 text-signal-300" />
                          </span>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-signal-200">POST → 200 OK</span>
                            <span className="font-mono text-mist-500">188ms</span>
                          </div>
                        </li>
                      </ol>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-line bg-white/[0.015] px-5 py-3">
                    <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.1em] text-mist-600">
                      <span className="rounded border border-line px-1.5 py-0.5">generation 0</span>
                      <span className="rounded border border-line px-1.5 py-0.5">idempotent</span>
                    </div>
                    <span className="font-mono text-[9.5px] text-mist-600">relay / worker</span>
                  </div>
                </div>

                <div className="absolute -bottom-5 -left-4 z-10 hidden items-center gap-2 rounded-xl border border-line-bright bg-ink-900/95 px-3.5 py-2.5 shadow-2xl backdrop-blur sm:flex">
                  <span className="grid size-7 place-items-center rounded-lg bg-white/[0.04] text-mist-300">
                    <Lock className="size-3.5" />
                  </span>
                  <div>
                    <p className="text-[10.5px] font-medium text-mist-200">Secrets encrypted</p>
                    <p className="font-mono text-[9px] text-mist-600">AES-256-GCM at rest</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="relative border-t border-white/[0.06] bg-ink-950/60">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-9 gap-y-3 px-5 py-5 sm:px-8">
              <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-mist-600">
                Built for
              </span>
              {['Stellar', 'Horizon', 'Soroban', 'PostgreSQL 16', 'NestJS', 'Next.js'].map(
                (name) => (
                  <span key={name} className="text-[12px] font-medium tracking-tight text-mist-500">
                    {name}
                  </span>
                ),
              )}
            </div>
          </div>
        </section>

        <section id="features" className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
          <div className="max-w-2xl">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-signal-400">
              Why relay
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-mist-50 sm:text-[40px] sm:leading-[1.1]">
              The webhook layer Stellar apps keep rebuilding.
            </h2>
            <p className="mt-4 text-[14.5px] leading-7 text-mist-400">
              Indexers answer “what happened.” Relay answers “did the customer hear about it?” It
              owns the hard part: durable fan-out, signed delivery, retries, replay, and the audit
              trail between your chain and your backend.
            </p>
          </div>

          <div className="mt-12 grid gap-3 md:grid-cols-6">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className={`group relative overflow-hidden rounded-xl border border-line bg-white/[0.015] p-6 transition-colors hover:border-line-bright hover:bg-white/[0.025] ${feature.span}`}
                >
                  <div className="flex items-start gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-ink-900 text-mist-300 transition-colors group-hover:text-signal-300">
                      <Icon className="size-4" />
                    </span>
                    <h3 className="pt-1 text-[14px] font-semibold text-mist-50">{feature.title}</h3>
                  </div>
                  <p className="mt-3.5 text-[12.5px] leading-6 text-mist-400">{feature.body}</p>

                  {feature.visual === 'outbox' ? (
                    <div className="mt-6 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                      <span className="rounded border border-line bg-ink-950 px-2 py-1 text-mist-400">
                        event + deliveries
                      </span>
                      <ArrowRight className="size-3 text-mist-600" />
                      <span className="rounded border border-signal-400/30 bg-signal-400/[0.07] px-2 py-1 text-signal-300">
                        single commit
                      </span>
                      <ArrowRight className="size-3 text-mist-600" />
                      <span className="rounded border border-line bg-ink-950 px-2 py-1 text-mist-400">
                        skip locked
                      </span>
                      <ArrowRight className="size-3 text-mist-600" />
                      <span className="rounded border border-line bg-ink-950 px-2 py-1 text-mist-400">
                        delivery worker
                      </span>
                    </div>
                  ) : null}

                  {feature.visual === 'signature' ? (
                    <div className="mt-6 rounded-lg border border-line bg-ink-950 px-3 py-2.5 font-mono text-[9.5px] leading-5 text-mist-500">
                      <span className="text-mist-600">HMAC-SHA256(</span>
                      <span className="text-signal-300">timestamp + &quot;.&quot; + body</span>
                      <span className="text-mist-600">)</span>
                    </div>
                  ) : null}

                  {feature.visual === 'stack' ? (
                    <div className="mt-6 flex gap-1.5">
                      <span className="h-1 flex-1 rounded-full bg-signal-400/60" />
                      <span className="h-1 flex-1 rounded-full bg-violet-400/40" />
                      <span className="h-1 flex-1 rounded-full bg-amber-400/40" />
                      <span className="h-1 flex-1 rounded-full bg-white/10" />
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        </section>

        <section id="how-it-works" className="border-y border-white/[0.06] bg-ink-900/40">
          <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-xl">
                <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-signal-400">
                  How it works
                </p>
                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-mist-50 sm:text-[40px] sm:leading-[1.1]">
                  Three moves. One durable trail.
                </h2>
              </div>
              <p className="max-w-sm text-[12.5px] leading-6 text-mist-500">
                Every step is observable. If something does not arrive, you can see the exact
                attempt, response, and next scheduled retry.
              </p>
            </div>

            <div className="mt-12 grid gap-3 md:grid-cols-3">
              {steps.map((step) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.number}
                    className="relative rounded-xl border border-line bg-ink-950/60 p-6"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-signal-400">{step.number}</span>
                      <Icon className="size-4 text-mist-600" />
                    </div>
                    <h3 className="mt-8 text-[15px] font-semibold text-mist-50">{step.title}</h3>
                    <p className="mt-2.5 text-[12.5px] leading-6 text-mist-400">{step.body}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="delivery" className="mx-auto max-w-7xl px-5 py-24 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-signal-400">
                Delivery semantics
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-mist-50 sm:text-[40px] sm:leading-[1.12]">
                At-least-once, with an audit trail.
              </h2>
              <p className="mt-4 text-[14px] leading-7 text-mist-400">
                A delivery is only successful on a 2xx response. Everything else is recorded and
                retried with backoff. Exhausted deliveries land in the dead-letter queue, where they
                can be replayed without losing the original attempt history.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-2">
                {states.map((state, index) => (
                  <span key={state.label} className="inline-flex items-center gap-2">
                    <span
                      className={`rounded-md border px-2.5 py-1.5 font-mono text-[10.5px] ${state.tone}`}
                    >
                      {state.label}
                    </span>
                    {index < states.length - 1 ? (
                      <ArrowRight className="size-3 text-mist-600" aria-hidden="true" />
                    ) : null}
                  </span>
                ))}
              </div>

              <ul className="mt-8 space-y-3">
                {[
                  'Retries default to 30s, 2m, 10m, 1h, and 6h windows.',
                  'Every attempt stores status, response body, error, and duration.',
                  'Replay creates a new generation; the unique key prevents doubles.',
                  'Endpoint secrets are encrypted at rest and can be rotated.',
                ].map((item) => (
                  <li key={item} className="flex gap-2.5 text-[12.5px] leading-6 text-mist-400">
                    <Check className="mt-1 size-3.5 shrink-0 text-signal-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <CodeBlock label="canonical envelope" code={envelope} />
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-line bg-white/[0.015] p-4">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                    request headers
                  </p>
                  <ul className="mt-3 space-y-2 font-mono text-[10px] text-mist-400">
                    <li>x-relay-id</li>
                    <li>x-relay-event-id</li>
                    <li>x-relay-attempt</li>
                    <li className="text-signal-300">x-relay-signature</li>
                  </ul>
                </div>
                <div className="rounded-xl border border-line bg-white/[0.015] p-4">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-mist-600">
                    guarantees
                  </p>
                  <ul className="mt-3 space-y-2 font-mono text-[10px] text-mist-400">
                    <li>at-least-once</li>
                    <li>stable event id</li>
                    <li>five-minute skew</li>
                    <li className="text-signal-300">raw-body signing</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="sdk" className="border-y border-white/[0.06] bg-ink-900/40">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-signal-400">
                SDK & quickstart
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-mist-50 sm:text-[40px] sm:leading-[1.12]">
                From clone to first delivery in minutes.
              </h2>
              <p className="mt-4 max-w-lg text-[14px] leading-7 text-mist-400">
                The console and SDK speak the same typed API. Use the client for endpoint
                management, and the verifier on the receiving side to reject forged or stale
                payloads.
              </p>

              <div className="mt-8 flex flex-wrap gap-2">
                {[
                  { icon: Terminal, label: 'TypeScript-first' },
                  { icon: Code2, label: 'Typed webhook envelope' },
                  { icon: ShieldCheck, label: 'Timing-safe verification' },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <span
                      key={item.label}
                      className="inline-flex items-center gap-1.5 rounded-md border border-line bg-white/[0.02] px-2.5 py-1.5 text-[11px] text-mist-400"
                    >
                      <Icon className="size-3" />
                      {item.label}
                    </span>
                  );
                })}
              </div>

              <div className="mt-8">
                <CodeBlock label="terminal" code={quickstart} />
              </div>
            </div>

            <div className="space-y-3">
              <CodeBlock label="express receiver" code={verifySnippet} />
              <div className="flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-4">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-amber-400" />
                <p className="text-[12px] leading-6 text-mist-400">
                  Verify against the <span className="text-mist-200">raw</span> request body.
                  Parsing and re-stringifying JSON changes the bytes and invalidates the signature.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="relative isolate overflow-hidden">
          <div
            className="pointer-events-none absolute inset-0 grid-haze opacity-60"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute left-1/2 top-1/2 h-[360px] w-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal-500/[0.08] blur-[110px]"
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-4xl px-5 py-28 text-center sm:px-8">
            <p className="text-[10.5px] font-medium uppercase tracking-[0.18em] text-signal-400">
              Testnet ready
            </p>
            <h2 className="mt-4 text-4xl font-semibold tracking-[-0.03em] text-mist-50 sm:text-5xl">
              Put your Stellar events on the record.
            </h2>
            <p className="mx-auto mt-5 max-w-2xl text-[14.5px] leading-7 text-mist-400">
              Spin up the relay locally, point a testnet endpoint at your receiver, and watch the
              attempts land. No vendor account, no per-event pricing, no black box.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link
                href="/dashboard"
                className="group inline-flex h-11 items-center gap-2 rounded-lg bg-signal-400 px-5 text-[13.5px] font-semibold text-ink-950 transition-colors hover:bg-signal-300"
              >
                Open the console
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <a
                href="https://github.com/OluRemiFour/stellar-event-relay"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-line-bright bg-white/[0.02] px-5 text-[13.5px] font-medium text-mist-200 transition-colors hover:border-mist-600 hover:text-mist-50"
              >
                View source
                <ArrowUpRight className="size-4" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
