**Description:**
No script exists to seed development database with realistic test data (tenants, endpoints, events, deliveries).

**Files likely involved:**
- `apps/api/prisma/seed.ts` (new file)
- `package.json` (add `db:seed` script)

**Definition of Done:**
- [ ] Create seed script with:
  - 3 tenants (one with API key prefix `test_`)
  - 5 endpoints per tenant (mix of active/paused)
  - 10 subscriptions covering all sourceTypes/networks
  - 50 events across ledgers
  - 100 deliveries in various states (pending, succeeded, dead)
- [ ] Run via `pnpm db:seed` (uses `prisma db seed`)
- [ ] Idempotent: safe to run multiple times
- [ ] Document in `DEVELOPMENT.md`