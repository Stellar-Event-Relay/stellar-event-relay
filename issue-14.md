**Description:**
Add e2e test for webhook delivery retry behavior with exponential backoff.

**Files likely involved:**
- `apps/api/test/deliveries.e2e-spec.ts` (extend or new)
- `apps/api/src/deliveries/delivery.worker.ts` (retry delays config)

**Definition of Done:**
- [ ] Mock failing webhook endpoint
- [ ] Verify attempt count increments
- [ ] Verify `nextAttemptAt` follows `DELIVERY_RETRY_DELAYS_MS` schedule
- [ ] Verify delivery moves to `dead` after max attempts
- [ ] Test: successful retry resets attempt count