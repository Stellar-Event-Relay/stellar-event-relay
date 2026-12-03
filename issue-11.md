**Description:**
Delivery worker query for claimable deliveries lacks optimal index on `(status, nextAttemptAt)`.

**Files likely involved:**
- `apps/api/prisma/schema.prisma` (line 144)
- `apps/api/src/deliveries/delivery.worker.ts` (line 96)

**Definition of Done:**
- [ ] Add composite index `@@index([status, nextAttemptAt])` to `Delivery` model
- [ ] Run `prisma migrate dev` to create migration
- [ ] Verify query plan uses index (EXPLAIN ANALYZE)
- [ ] Benchmark worker claim query before/after