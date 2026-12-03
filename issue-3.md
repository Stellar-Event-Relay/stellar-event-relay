**Description:**
No integration test exists for the cascade deletion of endpoints and their related deliveries/subscriptions.

**Files likely involved:**
- `apps/api/test/deliveries.e2e-spec.ts` (new file)
- `apps/api/src/endpoints/endpoints.service.ts` (line 123)

**Definition of Done:**
- [ ] Create e2e test for `DELETE /endpoints/:id`
- [ ] Verify deliveries, subscriptions, and audit logs are cascade-deleted
- [ ] Test 404 when deleting non-existent endpoint
- [ ] Test 403 when deleting another tenant's endpoint