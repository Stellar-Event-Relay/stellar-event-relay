# Soroban demo source contract

`contracts/relay-demo-source` is a small Soroban contract used to produce realistic contract events
for local development and demos. It is not required to run the relay.

## Functions

| Function | Behaviour |
| --- | --- |
| `initialize(admin)` | Sets the admin address once and extends instance TTL |
| `emit_payment(from, to, amount)` | Requires admin, increments a counter, emits a `payment` event |
| `emit_custom(name, payload)` | Requires admin, emits a named event with a bounded payload |
| `count()` | Returns the number of emitted events |
| `admin()` | Returns the configured admin address |
| `max_payload_bytes()` | Returns `1024` |

The contract checks admin authorization, uses checked arithmetic for the counter, rejects payloads
larger than 1024 bytes, and extends its TTL so demo state survives a session. Unit tests cover
success paths, unauthorized calls, overflow, and payload limits.

## Build and test

```bash
pnpm contract:test
pnpm contract:build
```

The build output is written to
`contracts/relay-demo-source/target/wasm32-unknown-unknown/release/relay_demo_source.wasm`.

## Wiring the relay

Deploy to testnet and set the resulting contract ID in a subscription:

```bash
DEMO_CONTRACT_ID=C... pnpm db:seed
```

The seed then adds a `contract_event` subscription filtered to that contract. The Soroban ingester
polls RPC checkpoints and normalizes matching contract events into the same envelope used for
Horizon payments.
