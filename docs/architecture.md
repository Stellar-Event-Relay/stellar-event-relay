# Architecture

Stellar Event Relay is a Postgres-native webhook delivery system. It does not own funds, does not
index chain state for querying, and does not need a separate broker. Its job starts when a Stellar
event is observed and ends when a signed HTTP request has a recorded outcome.

## Components

| Component | Responsibility |
| --- | --- |
| `apps/api` | REST API, tenant/admin auth, ingestion, fan-out matching, delivery worker, audit log |
| `apps/web` | Next.js operator console for endpoints, events, deliveries, dead letters, and audit |
| `packages/shared` | Zod schemas, wire types, constants, dedupe keys |
| `packages/sdk` | Typed API client and webhook signature verification |
| `contracts/relay-demo-source` | Soroban contract that emits realistic test events |

## Event lifecycle

```text
Horizon / Soroban RPC
        │  poll + checkpoint
        ▼
   Ingest service ──► normalize ──► FanoutService
                                      │ match subscriptions
                                      │ dedupe by (source, network, key, tenant, endpoint)
                                      ▼
                         event + delivery rows (one transaction)
                                      │
                                      ▼
                     Delivery worker claims with SKIP LOCKED
                                      │
                       HMAC sign + POST raw JSON body
                            ┌─────────┴──────────┐
                         2xx│                    │non-2xx / timeout
                            ▼                    ▼
                        succeeded        retrying → dead
```

### Fan-out

`FanoutService` normalizes payment and contract events into a canonical envelope, finds enabled
subscriptions for the tenant and network, then applies tenant-scoped filters (account, asset,
contract, event name). A dedupe key prevents the same source event from creating duplicate
deliveries for one endpoint. If nothing matches, the event is ignored by default; the local
simulator opts into persisting unmatched events for debugging.

The event row and all delivery rows are inserted in one Prisma transaction. There is no window in
which an event exists without its delivery obligations.

### Delivery worker

The worker runs as a Nest scheduled task. Each tick:

1. Recovers deliveries stuck in `delivering` for more than five minutes (a crashed worker).
2. Claims up to five rows with `FOR UPDATE SKIP LOCKED`.
3. Signs the raw JSON body with the endpoint's decrypted secret.
4. Sends the request with a timeout and manual redirect handling.
5. Records a `delivery_attempts` row and updates status, counters, next attempt time, and last error.

Only a 2xx response counts as success. Redirects, 3xx, 4xx, and 5xx are all failures. Retries use
configurable backoff windows (default 30s, 2m, 10m, 1h, 6h). After the final failure the delivery
moves to `dead` and an audit entry is written.

### Replay

Replay creates a new delivery row for the same event and endpoint with an incremented `generation`.
The unique key includes event, endpoint, and generation, so re-running a replay cannot create a
duplicate within the same generation. Original attempts remain untouched.

## Isolation and secrets

- Tenant API keys are HMAC-SHA256 hashed with a server-side pepper; only a prefix is stored for
  display. The plaintext is returned once at provisioning time.
- Webhook secrets are encrypted with AES-256-GCM and a fixed AAD string before storage.
- Every tenant-scoped query filters through the endpoint's `tenantId`; admin provisioning is a
  separate guarded path.
- Outbound URLs are validated against private/loopback/link-local ranges. Dev-only flags can relax
  this for local receivers.
- The API does not follow redirects automatically.

## Data model

Core tables: `tenants`, `endpoints`, `subscriptions`, `events`, `deliveries`,
`delivery_attempts`, `ingest_checkpoints`, `audit_logs`. Enums are lowercase in Postgres
(`delivery_status`, `attempt_outcome`, etc.); raw SQL casts must match that casing.

## Failure modes

| Failure | Behaviour |
| --- | --- |
| Database unavailable | Health readiness reports down; API returns 503 when it can no longer query |
| Receiver timeout | Attempt recorded as `timeout`, retry scheduled |
| Worker crash mid-send | Lock expires after five minutes and delivery is reclaimed |
| Duplicate source event | Dedupe key prevents a second delivery for the same endpoint |
| Signature rejected by receiver | Receiver returns non-2xx; relay retries and records the response |
