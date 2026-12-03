**Description:**
OpenAPI spec is missing documentation for webhook retry headers (`X-Delivery-Attempt`, `X-Delivery-ID`, `X-Event-Type`, `X-Event-ID`).

**Files likely involved:**
- `apps/api/src/common/http/openapi.ts` (or wherever OpenAPI is configured)
- `apps/api/src/deliveries/delivery.worker.ts` (headers sent)

**Definition of Done:**
- [ ] Add retry header schemas to OpenAPI spec
- [ ] Document header values and when they're present
- [ ] Verify generated docs at `/docs` show the headers