# Contributing

## Development loop

```bash
pnpm install
pnpm setup
pnpm db:up
pnpm db:generate
pnpm db:migrate
pnpm dev
```

Before opening a pull request, run:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm build
pnpm test
pnpm test:e2e
```

Contract changes additionally require `cargo fmt --check`, `cargo clippy -- -D warnings`,
`pnpm contract:test`, and `pnpm contract:build`.

## Conventions

- Conventional commit messages (`feat:`, `fix:`, `docs:`, etc.) are enforced by commitlint.
- Keep wire types in `packages/shared`; both API and web consume them.
- Never statically import `@stellar/stellar-sdk` from NestJS CommonJS modules. Use a lazy
  `await import(...)` inside the method so the ESM-only dependencies do not break Jest.
- Raw SQL enum casts are lowercase and quoted, for example `'succeeded'::"delivery_status"`.
- Do not add comments unless the surrounding style requires them; prefer descriptive names.
- Tenant-scoped queries must filter through `endpoint.tenantId`.

## Reporting bugs

Include the API version, network, event type, delivery ID, and the relevant attempt response body.
Redact API keys and webhook secrets.
