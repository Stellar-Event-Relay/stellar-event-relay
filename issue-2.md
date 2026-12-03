**Description:**
Event payload handling in `fanout.service.ts` lacks strict null checks, allowing `undefined` values to propagate to webhook deliveries.

**Files likely involved:**
- `apps/api/src/ingest/fanout.service.ts` (lines 68-106)

**Definition of Done:**
- [ ] Add strict null checks / zod validation for `envelope` payload
- [ ] Ensure `payload` is always a valid JSON-serializable object
- [ ] Add unit tests for edge cases (null, undefined, circular refs)
- [ ] Verify existing tests pass