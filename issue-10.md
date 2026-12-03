**Description:**
Prisma 6.x introduces breaking changes. Update dependencies and provide migration guide.

**Files likely involved:**
- `package.json` / `pnpm-lock.yaml`
- `apps/api/prisma/schema.prisma` (check for deprecated features)
- `MIGRATION_GUIDE.md` (new file)

**Definition of Done:**
- [ ] Bump `@prisma/client` and `prisma` to latest 6.x
- [ ] Run `prisma generate` and `prisma migrate dev`
- [ ] Fix any breaking changes (e.g., middleware API, `$extends`)
- [ ] Document migration steps in `MIGRATION_GUIDE.md`
- [ ] Verify all tests pass