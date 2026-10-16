# API reference

Base URL: `http://127.0.0.1:3001/v1`. Interactive Swagger UI is served at
`http://127.0.0.1:3001/docs`.

Every response is wrapped as `{ "data": ... }`. Errors are wrapped as
`{ "error": { "code": "...", "message": "...", "details": ... } }`.

## Authentication

Tenant endpoints require `x-api-key: <tenant key>`. Admin endpoints require
`x-admin-token: <admin token>`. API keys are shown only when a tenant is provisioned or seeded.

## Endpoints

| Method | Path | Scope | Description |
| --- | --- | --- | --- |
| GET | `/healthz` | public | Readiness including database check |
| GET | `/healthz/live` | public | Liveness probe |
| POST | `/admin/tenants` | admin | Provision a tenant; returns API key once |
| GET | `/admin/tenants` | admin | List tenants |
| POST | `/admin/events/simulate` | admin | Ingest a synthetic payment or contract event |
| GET | `/me` | tenant | Current tenant summary |
| GET | `/stats` | tenant | Dashboard counters and rolling 24h success rate |
| GET/POST | `/endpoints` | tenant | List or create endpoints |
| GET/PATCH/DELETE | `/endpoints/:id` | tenant | Manage one endpoint |
| POST | `/endpoints/:id/rotate-secret` | tenant | Rotate signing secret; returns it once |
| POST | `/endpoints/:id/test` | tenant | Send one signed test event |
| GET/POST | `/endpoints/:id/subscriptions` | tenant | List or add filters |
| PATCH/DELETE | `/endpoints/:id/subscriptions/:subscriptionId` | tenant | Update or remove a filter |
| GET | `/events` | tenant | Cursor-paginated event list (`type`, `limit`, `cursor`) |
| GET | `/events/:id` | tenant | One event |
| GET | `/deliveries` | tenant | Cursor list (`status`, `endpointId`, `limit`, `cursor`) |
| GET | `/deliveries/dead` | tenant | Dead-letter list |
| GET | `/deliveries/:id` | tenant | Delivery with attempt history |
| POST | `/deliveries/:id/replay` | tenant | Replay one delivery |
| POST | `/deliveries/replay` | tenant | Replay up to 100 IDs |
| GET | `/audit-logs` | tenant | Cursor-paginated audit log (`action`, `limit`, `cursor`) |

## Provision a tenant

```bash
curl -X POST http://127.0.0.1:3001/v1/admin/tenants \
  -H 'content-type: application/json' \
  -H "x-admin-token: $ADMIN_TOKEN" \
  -d '{"name":"Acme"}'
```

## Create an endpoint

```bash
curl -X POST http://127.0.0.1:3001/v1/endpoints \
  -H 'content-type: application/json' \
  -H "x-api-key: $RELAY_API_KEY" \
  -d '{
    "name": "Payments",
    "url": "https://api.example.com/hooks/stellar",
    "subscriptions": [
      { "sourceType": "payment", "network": "testnet", "assetCode": "USDC", "assetIssuer": "G..." }
    ]
  }'
```

The response includes `data.secret`. Store it immediately; later reads only expose `secretPrefix`.

## Subscription filters

- `payment`: optional `account`, `assetCode`, `assetIssuer`. A native asset uses `code: "XLM"`
  and no issuer.
- `contract_event`: `contractId` is required; `eventName` is optional.
- All filters accept `network` (`testnet` or `mainnet`) and `enabled`.

## Pagination

List endpoints return `{ items, nextCursor }`. Pass the cursor back as `?cursor=...`; pass
`?limit=` from 1 to 100. Iteration stops when `nextCursor` is `null`.

## Simulate a payment

```bash
curl -X POST http://127.0.0.1:3001/v1/admin/events/simulate \
  -H 'content-type: application/json' \
  -H "x-admin-token: $ADMIN_TOKEN" \
  -d '{
    "type": "payment.received",
    "network": "testnet",
    "data": {
      "from": "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      "to":   "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBM4Q",
      "amount": "25.0000000",
      "asset": { "code": "XLM", "issuer": null },
      "operationType": "payment",
      "memo": null,
      "memoType": null
    }
  }'
```

The response includes `eventId`, `deliveryCount`, `duplicate`, and `ignored`.
