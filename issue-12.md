**Description:**
Implement zero-downtime `ENCRYPTION_KEY` rotation with re-encryption of existing `secretCiphertext` values.

**Files likely involved:**
- `apps/api/src/endpoints/endpoints.service.ts` (encryption/decryption logic)
- `scripts/rotate-encryption-key.ts` (new migration script)
- `apps/api/src/common/crypto.ts` (if exists)

**Definition of Done:**
- [ ] Add `ENCRYPTION_KEY_VERSION` to endpoint model (or metadata)
- [ ] Implement dual-key decryption (old + new) during transition
- [ ] Create migration script to re-encrypt all `secretCiphertext` values
- [ ] Document rotation procedure in runbook
- [ ] Test: rotate key, verify old endpoints still work, new endpoints use new key