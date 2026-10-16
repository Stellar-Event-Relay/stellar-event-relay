# Demo walkthrough

This is the shortest path from a clean checkout to a signed webhook delivery.

## 1. Start infrastructure

```bash
pnpm install
pnpm setup
pnpm db:up
pnpm db:generate
pnpm db:migrate
pnpm db:seed
```

## 2. Start the receiver, API, and console

In three terminals:

```bash
node scripts/demo-receiver.mjs
pnpm --filter @stellar-relay/api dev
pnpm --filter @stellar-relay/web dev
```

The receiver verifies each signature and prints the delivery ID, event type, and payload.

## 3. Sign in to the console

Open <http://localhost:3000/dashboard> and paste
`ser_demo_local_development_key_0001`. The key is kept in session storage.

## 4. Simulate an event

```bash
curl -X POST http://127.0.0.1:3001/v1/admin/events/simulate \
  -H 'content-type: application/json' \
  -H "x-admin-token: $ADMIN_TOKEN" \
  -d '{
    "type": "payment.received",
    "network": "testnet",
    "data": {
      "from": "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      "to": "GBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBM4Q",
      "amount": "25.0000000",
      "asset": { "code": "XLM", "issuer": null },
      "operationType": "payment",
      "memo": null,
      "memoType": null
    }
  }'
```

Within one poll interval, the deliveries page shows a `succeeded` delivery with one verified
attempt. The receiver log contains a valid HMAC signature.

## Screenshots

Landing page and live API reference:

![Landing page](./screenshots/landing.png)

![API reference](./screenshots/api-docs.png)

Delivery console with a verified signed delivery:

![Dashboard](./screenshots/dashboard.png)
