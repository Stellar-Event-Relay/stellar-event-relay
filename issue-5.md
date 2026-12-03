**Description:**
No Architecture Decision Record exists for the choice of Supabase session pooler vs direct database connections.

**Files likely involved:**
- `docs/adr/001-database-connection-strategy.md` (new file)

**Definition of Done:**
- [ ] Create ADR documenting: context, decision, consequences
- [ ] Cover: pooler benefits (connection reuse, IPv6), tradeoffs (added latency, pgbouncer limitations)
- [ ] Link to Supabase docs and Prisma connection pooling guide