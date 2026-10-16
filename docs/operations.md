# Operations

## Local development

```bash
pnpm install
pnpm setup
pnpm db:up
pnpm db:generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Docker Compose publishes Postgres on `127.0.0.1:15432` to avoid collisions. CI uses the standard
`5432` port inside its service container.

The seed creates:

- Tenant API key: `ser_demo_local_development_key_0001`
- Webhook secret: `whsec_demo_local_development_secret_0001`
- Endpoint: `http://127.0.0.1:4000/webhook`

Run `node scripts/demo-receiver.mjs` in another terminal to receive signed test traffic. The
receiver verifies each signature and prints the parsed envelope.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Primary Postgres connection |
| `TEST_DATABASE_URL` | E2E test database |
| `API_KEY_PEPPER` | HMAC pepper for tenant API keys |
| `ENCRYPTION_KEY` | Base64 32-byte AES-GCM key for webhook secrets |
| `ADMIN_TOKEN` | Provisioning and simulator token |
| `INGEST_HORIZON_ENABLED` / `INGEST_SOROBAN_ENABLED` | Toggle pollers |
| `INGEST_POLL_INTERVAL_MS` | Poller interval |
| `DELIVERY_POLL_INTERVAL_MS` | Worker interval |
| `DELIVERY_MAX_ATTEMPTS` | Retry budget |
| `DELIVERY_RETRY_DELAYS_MS` | Comma-separated backoff windows |
| `ALLOW_PRIVATE_WEBHOOKS` / `ALLOW_HTTP_WEBHOOKS` | Dev-only SSRF escape hatches |
| `WEB_ORIGIN` | Allowed dashboard origin for CORS |
| `NEXT_PUBLIC_API_URL` | Dashboard API base, including `/v1` |

## Health and monitoring

- `GET /v1/healthz/live` — process is running.
- `GET /v1/healthz` — process and database are reachable.
- Dashboard overview — endpoints, subscriptions, 24h success rate, pending count, dead letters.
- Delivery detail — every attempt with response status, captured body, error, and duration.
- Audit log — control-plane actions, including secret rotation and replay.

## Production checklist

1. Use a managed PostgreSQL 16 instance with TLS and automated backups.
2. Generate fresh `API_KEY_PEPPER`, `ENCRYPTION_KEY`, and `ADMIN_TOKEN`; never reuse seed values.
3. Set `ALLOW_PRIVATE_WEBHOOKS=false` and `ALLOW_HTTP_WEBHOOKS=false`.
4. Restrict admin routes at the network layer as well as by token.
5. Run one or more API replicas; transaction locks make the worker safe to scale horizontally.
6. Alert on dead-letter count, success rate, and health readiness.
7. Set a real `WEB_ORIGIN` and terminate TLS in front of both apps.

## Scaling notes

The claim query uses `FOR UPDATE SKIP LOCKED`, so additional workers can run without double
processing. Hot rows stay short-lived because sends happen outside the claim transaction. If send
volume grows, tune `DELIVERY_POLL_INTERVAL_MS` and batch size before adding infrastructure.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| All deliveries stay `pending` | Delivery worker logs, database connectivity, poll interval |
| Receiver rejects signatures | Raw body handling, timestamp skew, rotated secret |
| `validation_error` on endpoint create | URL must be HTTPS and public unless dev overrides are on |
| Horizon errors in logs | Outbound network access or `HORIZON_URL`; simulation still works offline |
| E2E tests cannot connect | `TEST_DATABASE_URL` and that the test database has migrations applied |
