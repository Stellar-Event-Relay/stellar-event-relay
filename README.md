# Stellar Event Relay

Self-hosted, multi-tenant webhook delivery for Stellar payments and Soroban contract
events. Built for teams that need signed, retried, replayable notifications without
running Redis, Kafka, or a third-party delivery vendor.

> Testnet only in the current release. Not affiliated with the Stellar Development
> Foundation.

## Status

The monorepo is functional end to end: NestJS API, Postgres outbox and worker, Next.js dashboard,
shared schemas, TypeScript SDK, Soroban demo contract, CI, and documentation. Delivery is
at-least-once with signed payloads, retries, dead letters, replay, and an audit trail.

## Requirements

- Node.js 22.12+ (CI uses Node 24)
- pnpm 9+ (this repo is pinned to pnpm 10.28)
- Docker Desktop or a local PostgreSQL 16 instance
- Rust stable with the `wasm32-unknown-unknown` target (contract work only)

## Quick start

```bash
pnpm install
pnpm setup
pnpm db:up
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

- API: <http://localhost:3001/v1/healthz>
- API docs: <http://localhost:3001/docs>
- Dashboard: <http://localhost:3000>

`pnpm setup` creates a local `.env` with fresh random secrets and prints the admin
token. The seed script prints a demo tenant API key. Neither file is committed.

To see a signed delivery locally, run `node scripts/demo-receiver.mjs` in another terminal, then
follow the [demo walkthrough](./docs/demo.md).

## Features

- Canonical envelope for Horizon payments and Soroban contract events
- Transactional outbox with `FOR UPDATE SKIP LOCKED` and no external broker
- Tenant API keys, per-endpoint HMAC secrets, AES-256-GCM encryption at rest
- Replays as new generations, dead-letter queue, and attempt-level audit trail
- Next.js console for endpoints, filters, events, deliveries, dead letters, and audit
- TypeScript SDK for typed API access and timing-safe webhook verification

## Documentation

- [Architecture](./docs/architecture.md)
- [API reference](./docs/api.md)
- [Webhook verification](./docs/webhooks.md)
- [Operations](./docs/operations.md)
- [Soroban demo contract](./docs/contract.md)
- [Demo walkthrough](./docs/demo.md)
- [Contributing](./CONTRIBUTING.md)
- [Security](./SECURITY.md)

## Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Run API, web, and package watchers |
| `pnpm build` | Build all workspaces |
| `pnpm lint` | ESLint across the monorepo |
| `pnpm typecheck` | TypeScript checks |
| `pnpm test` | Unit tests |
| `pnpm test:e2e` | API end-to-end tests (requires Postgres) |
| `pnpm db:up` | Start Postgres with Docker Compose |
| `pnpm db:migrate` | Apply Prisma migrations |
| `pnpm db:seed` | Seed a demo tenant |
| `pnpm format` | Format with Prettier |

## Monorepo layout

```text
apps/api            NestJS API, ingestion workers, delivery worker, Prisma
apps/web            Next.js dashboard
contracts           Soroban demo event-source contract
packages/shared     Zod schemas and shared TypeScript types
packages/sdk        TypeScript client and webhook signature verifier
docs                Architecture, API, webhook, operations, and demo references
scripts             Local setup, environment loader, demo webhook receiver
```

## License

MIT. See [LICENSE](./LICENSE).
