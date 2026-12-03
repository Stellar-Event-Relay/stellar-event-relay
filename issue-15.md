**Description:**
Audit log entries lack structured metadata for programmatic querying (e.g., filtering by action type, target).

**Files likely involved:**
- `apps/api/src/common/audit/audit.service.ts`
- `apps/api/prisma/schema.prisma` (AuditLog model, line 175-188)

**Definition of Done:**
- [ ] Add `action` enum/const for consistent action names (CREATE, UPDATE, DELETE, ROTATE_KEY, etc.)
- [ ] Ensure `targetType` and `targetId` are always populated
- [ ] Add index on `(tenantId, action, createdAt)`
- [ ] Update audit calls throughout codebase to use structured actions
- [ ] Add admin endpoint `GET /v1/audit-logs?action=ROTATE_KEY&targetType=endpoint`