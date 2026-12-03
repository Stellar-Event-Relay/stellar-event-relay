**Description:**
When a delivery attempt fails, the `lockedAt` timestamp is not cleared, causing the delivery worker to skip this delivery until the lock expires naturally.

**Reproduction:**
1. Create a delivery with a failing webhook endpoint
2. Let the delivery worker pick it up (sets `lockedAt`)
3. Delivery fails with network error
4. Observe `lockedAt` remains set, delivery stuck until TTL

**Expected:** `lockedAt` should be cleared on failure so the delivery can be retried immediately on next poll.

**Files likely involved:**
- `apps/api/src/deliveries/delivery.worker.ts` (lines 158-170)
- `apps/api/src/deliveries/deliveries.service.ts`

**Definition of Done:**
- [ ] Fix the transaction to clear `lockedAt` on failure
- [ ] Add integration test covering failure path
- [ ] Verify existing tests pass