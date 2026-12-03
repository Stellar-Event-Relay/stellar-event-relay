**Description:**
Delivery worker logs lack correlation IDs, making it hard to trace a delivery across retries and services.

**Files likely involved:**
- `apps/api/src/deliveries/delivery.worker.ts`
- `apps/api/src/common/logger.ts` (or logging setup)
- `apps/api/src/ingest/fanout.service.ts` (add correlation ID at fanout)

**Definition of Done:**
- [ ] Generate correlation ID at event ingestion (fanout)
- [ ] Pass correlation ID through delivery creation → worker → attempt
- [ ] Include `correlationId` in all structured log lines
- [ ] Verify logs are queryable by correlation ID