**Description:**
Add unit tests for `endpoints.service.ts` subscription validation logic (duplicate prevention, contract/event filtering).

**Files likely involved:**
- `apps/api/test/endpoints.service.spec.ts` (new file)
- `apps/api/src/endpoints/endpoints.service.ts` (lines 201-275)

**Definition of Done:**
- [ ] Test: duplicate subscription rejected (same endpoint + sourceType + filters)
- [ ] Test: contract ID filtering works for contract events
- [ ] Test: asset code/issuer filtering works for payments
- [ ] Test: event name filtering works for contract events
- [ ] Achieve >90% coverage on validation functions