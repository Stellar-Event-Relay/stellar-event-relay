import { describe, expect, it } from 'vitest';
import { parseSignatureHeader, signWebhookPayload, verifyWebhook } from '../src';

const SECRET = 'whsec_test_secret_123';
const PAYLOAD = JSON.stringify({ id: 'evt_1', type: 'payment.received' });
const NOW = 1_800_000_000;

describe('verifyWebhook', () => {
  it('accepts a valid signature', () => {
    const header = signWebhookPayload(PAYLOAD, SECRET, NOW);
    const result = verifyWebhook({
      payload: PAYLOAD,
      signatureHeader: header,
      secret: SECRET,
      now: NOW,
    });
    expect(result.valid).toBe(true);
    expect(result.timestamp).toBe(NOW);
  });

  it('rejects a tampered payload', () => {
    const header = signWebhookPayload(PAYLOAD, SECRET, NOW);
    const result = verifyWebhook({
      payload: `${PAYLOAD} `,
      signatureHeader: header,
      secret: SECRET,
      now: NOW,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('signature_mismatch');
  });

  it('rejects stale timestamps', () => {
    const header = signWebhookPayload(PAYLOAD, SECRET, NOW - 600);
    const result = verifyWebhook({
      payload: PAYLOAD,
      signatureHeader: header,
      secret: SECRET,
      now: NOW,
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toBe('timestamp_out_of_tolerance');
  });

  it('accepts any matching signature during secret rotation', () => {
    const oldHeader = signWebhookPayload(PAYLOAD, 'whsec_old', NOW);
    const newHeader = signWebhookPayload(PAYLOAD, SECRET, NOW);
    const combined = `t=${NOW},${oldHeader.split(',')[1]},${newHeader.split(',')[1]}`;
    const result = verifyWebhook({
      payload: PAYLOAD,
      signatureHeader: combined,
      secret: SECRET,
      now: NOW,
    });
    expect(result.valid).toBe(true);
  });

  it('rejects malformed headers', () => {
    expect(
      verifyWebhook({ payload: PAYLOAD, signatureHeader: 'nope', secret: SECRET, now: NOW }),
    ).toEqual({ valid: false, reason: 'malformed_header' });
  });

  it('rejects an empty secret', () => {
    const header = signWebhookPayload(PAYLOAD, SECRET, NOW);
    expect(
      verifyWebhook({ payload: PAYLOAD, signatureHeader: header, secret: '', now: NOW }).reason,
    ).toBe('invalid_secret');
  });
});

describe('parseSignatureHeader', () => {
  it('parses multiple signatures', () => {
    expect(parseSignatureHeader('t=123,v1=aa,v1=bb')).toEqual({
      timestamp: 123,
      signatures: ['aa', 'bb'],
    });
  });

  it('rejects duplicate timestamps', () => {
    expect(parseSignatureHeader('t=123,t=124,v1=aa')).toBeNull();
  });
});
