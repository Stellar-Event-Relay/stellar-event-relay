# Webhook verification

## Envelope

Every delivery POSTs this JSON body:

```json
{
  "id": "evt_01j9p2m8w4",
  "type": "payment.received",
  "schemaVersion": 1,
  "createdAt": "2026-11-14T09:21:04.000Z",
  "data": { "..." : "..." },
  "provenance": {
    "network": "testnet",
    "ledger": 1234567,
    "txHash": "9f2c...",
    "pagingToken": "1234567-1",
    "explorerUrl": "https://stellar.expert/explorer/testnet/tx/9f2c..."
  }
}
```

`type` is either `payment.received` or `contract.event`. `data` follows the matching Zod schema in
`packages/shared`.

## Headers

| Header | Meaning |
| --- | --- |
| `x-relay-signature` | `t=<unix seconds>,v1=<hex HMAC-SHA256>` |
| `x-relay-id` | Delivery ID; use as an idempotency key |
| `x-relay-event-id` | Stable event ID |
| `x-relay-attempt` | Attempt number within this generation |
| `x-relay-timestamp` | Unix seconds used in the signature |

## Signature

The signed message is exactly:

```text
<timestamp>.<raw request body bytes>
```

The secret is the one-time value shown when the endpoint or its secret was created. Signing uses
HMAC-SHA256. Timestamps older than five seconds beyond the allowed skew are rejected by the SDK.

## Verify with the SDK

```ts
import { verifyWebhook } from '@stellar-relay/sdk';

const result = verifyWebhook({
  payload: rawBodyBuffer,
  signatureHeader: req.headers['x-relay-signature'] as string,
  secret: process.env.RELAY_WEBHOOK_SECRET!,
});

if (!result.valid) {
  return res.status(400).json({ error: result.reason });
}
```

## Verify manually

1. Read the request body as raw bytes. Do not parse and re-stringify JSON first.
2. Parse `t` and `v1` from the signature header.
3. Reject timestamps outside the tolerance window.
4. Compute `hex(HMAC_SHA256(secret, `${t}.${rawBody}`))`.
5. Compare with `v1` using a constant-time comparison.
6. Deduplicate on `x-relay-id`; at-least-once delivery means the same delivery may arrive twice
   after a network failure.

## Failure semantics

Respond with any 2xx status to mark the delivery successful. Everything else is retried with
backoff and finally lands in the dead-letter queue. Captured response bodies are visible on the
delivery detail screen. Replay after fixing the receiver creates a new generation and reuses the
original envelope.
