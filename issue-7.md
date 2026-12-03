**Description:**
Add `GET /v1/tenants/:id/stats` endpoint returning aggregate counts for dashboard cards (endpoints, subscriptions, deliveries, events).

**Files likely involved:**
- `apps/api/src/admin/admin.controller.ts` (new endpoint)
- `apps/api/src/admin/admin.service.ts` (new, or extend existing)
- `apps/api/src/prisma/prisma.service.ts` (aggregation queries)

**Definition of Done:**
- [ ] Implement endpoint with proper tenant authorization
- [ ] Return: `{ endpoints: { total, active }, subscriptions: { total, enabled }, deliveries: { pending, succeeded, dead }, events: { total } }`
- [ ] Add unit tests for stats aggregation
- [ ] Update OpenAPI spec