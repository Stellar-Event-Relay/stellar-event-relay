import { describe, expect, it } from 'vitest';
import {
  contractEventDedupeKey,
  paymentDedupeKey,
  relayEventSchema,
  subscriptionInputSchema,
  createEndpointSchema,
} from '../src';

const ACCOUNT = `G${'A'.repeat(55)}`;
const CONTRACT = `C${'A'.repeat(55)}`;
const TX_HASH = 'a'.repeat(64);

describe('endpoint validation', () => {
  it('accepts https endpoints', () => {
    const result = createEndpointSchema.safeParse({
      name: 'Production receiver',
      url: 'https://example.com/webhooks/stellar',
    });
    expect(result.success).toBe(true);
  });

  it('rejects non-http schemes', () => {
    const result = createEndpointSchema.safeParse({
      name: 'FTP receiver',
      url: 'ftp://example.com/webhooks',
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty names', () => {
    const result = createEndpointSchema.safeParse({
      name: '   ',
      url: 'https://example.com/hook',
    });
    expect(result.success).toBe(false);
  });
});

describe('subscription validation', () => {
  it('accepts a payment subscription with an account', () => {
    const result = subscriptionInputSchema.safeParse({
      sourceType: 'payment',
      account: ACCOUNT,
    });
    expect(result.success).toBe(true);
  });

  it('requires contractId for contract event subscriptions', () => {
    const result = subscriptionInputSchema.safeParse({
      sourceType: 'contract_event',
      eventName: 'payment',
    });
    expect(result.success).toBe(false);
  });

  it('accepts a contract event subscription with an event name', () => {
    const result = subscriptionInputSchema.safeParse({
      sourceType: 'contract_event',
      contractId: CONTRACT,
      eventName: 'payment',
    });
    expect(result.success).toBe(true);
  });

  it('rejects contract filters on payment subscriptions', () => {
    const result = subscriptionInputSchema.safeParse({
      sourceType: 'payment',
      contractId: CONTRACT,
    });
    expect(result.success).toBe(false);
  });

  it('requires assetCode when assetIssuer is present', () => {
    const result = subscriptionInputSchema.safeParse({
      sourceType: 'payment',
      assetIssuer: ACCOUNT,
    });
    expect(result.success).toBe(false);
  });
});

describe('event envelope', () => {
  it('parses a payment event', () => {
    const event = relayEventSchema.parse({
      id: 'evt_123',
      type: 'payment.received',
      schemaVersion: 1,
      createdAt: '2026-11-14T12:00:00.000Z',
      data: {
        from: ACCOUNT,
        to: ACCOUNT,
        amount: '10.0000000',
        asset: { code: 'XLM', issuer: null },
        operationType: 'payment',
        memo: 'invoice-42',
        memoType: 'text',
      },
      provenance: {
        network: 'testnet',
        ledger: 123,
        txHash: TX_HASH,
        pagingToken: '123-1',
        explorerUrl: `https://stellar.expert/explorer/testnet/tx/${TX_HASH}`,
      },
    });
    expect(event.type).toBe('payment.received');
  });
});

describe('dedupe keys', () => {
  it('builds stable payment keys', () => {
    expect(paymentDedupeKey('testnet', 'op-1')).toBe('payment:testnet:op-1');
  });

  it('builds stable contract event keys', () => {
    expect(contractEventDedupeKey('testnet', CONTRACT, 'token-1')).toBe(
      `contract:testnet:${CONTRACT}:token-1`,
    );
  });
});
