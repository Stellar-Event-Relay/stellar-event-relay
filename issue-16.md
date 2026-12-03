**Description:**
Health check endpoint doesn't verify database connectivity — only returns 200 OK.

**Files likely involved:**
- `apps/api/src/health/health.controller.ts` (line 14)

**Definition of Done:**
- [ ] Extend `GET /health` to run `SELECT 1` via Prisma
- [ ] Return `{ status: 'ok', database: 'connected' }` or `{ status: 'degraded', database: 'disconnected' }`
- [ ] Add readiness probe (`/health/ready`) vs liveness probe (`/health/live`) distinction
- [ ] Configure Kubernetes/Docker health checks accordingly