**Description:**
`INGEST_POLL_INTERVAL_MS` requires process restart to change. Expose it as a runtime-reloadable config via SIGHUP.

**Files likely involved:**
- `apps/api/src/config/env.ts` (add runtime reload)
- `apps/api/src/ingest/horizon-ingest.service.ts` / `soroban-ingest.service.ts`
- `apps/api/src/main.ts` (signal handler)

**Definition of Done:**
- [ ] Add SIGHUP handler to reload config from env
- [ ] Update ingest services to use dynamic interval
- [ ] Test: change env, send SIGHUP, verify new interval takes effect
- [ ] Document in `DEVELOPMENT.md`