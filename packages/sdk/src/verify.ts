import { createHmac, timingSafeEqual } from 'node:crypto';
import { DEFAULT_SIGNATURE_TOLERANCE_SECONDS } from '@stellar-relay/shared';

export type VerificationFailureReason =
  'malformed_header' | 'timestamp_out_of_tolerance' | 'signature_mismatch' | 'invalid_secret';

export interface VerifyWebhookOptions {
  /** Raw request body exactly as received. Do not parse and re-stringify first. */
  payload: string | Buffer;
  /** Value of the x-relay-signature header. */
  signatureHeader: string;
  /** Endpoint signing secret, including the whsec_ prefix. */
  secret: string;
  /** Allowed clock skew in seconds. Defaults to 5 minutes. */
  toleranceSeconds?: number;
  /** Unix timestamp in seconds. Injectable for tests. */
  now?: number;
}

export interface VerifyWebhookResult {
  valid: boolean;
  reason?: VerificationFailureReason;
  timestamp?: number;
}

interface ParsedSignatureHeader {
  timestamp: number;
  signatures: string[];
}

export function parseSignatureHeader(header: string): ParsedSignatureHeader | null {
  const timestamps: string[] = [];
  const signatures: string[] = [];

  for (const part of header.split(',')) {
    const separator = part.indexOf('=');
    if (separator === -1) {
      return null;
    }
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!value) {
      return null;
    }
    if (key === 't') {
      timestamps.push(value);
    } else if (key === 'v1') {
      signatures.push(value);
    }
  }

  if (timestamps.length !== 1 || signatures.length === 0) {
    return null;
  }
  const rawTimestamp = timestamps[0];
  if (!rawTimestamp || !/^\d{1,12}$/.test(rawTimestamp)) {
    return null;
  }
  return { timestamp: Number(rawTimestamp), signatures };
}

export function verifyWebhook(options: VerifyWebhookOptions): VerifyWebhookResult {
  if (!options.secret) {
    return { valid: false, reason: 'invalid_secret' };
  }

  const parsed = parseSignatureHeader(options.signatureHeader);
  if (!parsed) {
    return { valid: false, reason: 'malformed_header' };
  }

  const now = options.now ?? Math.floor(Date.now() / 1000);
  const tolerance = options.toleranceSeconds ?? DEFAULT_SIGNATURE_TOLERANCE_SECONDS;
  if (Math.abs(now - parsed.timestamp) > tolerance) {
    return {
      valid: false,
      reason: 'timestamp_out_of_tolerance',
      timestamp: parsed.timestamp,
    };
  }

  const body = Buffer.isBuffer(options.payload)
    ? options.payload
    : Buffer.from(options.payload, 'utf8');
  const signedPayload = Buffer.concat([Buffer.from(`${parsed.timestamp}.`, 'utf8'), body]);
  const expected = createHmac('sha256', options.secret).update(signedPayload).digest();

  for (const signature of parsed.signatures) {
    if (!/^[0-9a-f]{64}$/i.test(signature)) {
      continue;
    }
    const candidate = Buffer.from(signature, 'hex');
    if (candidate.length === expected.length && timingSafeEqual(candidate, expected)) {
      return { valid: true, timestamp: parsed.timestamp };
    }
  }

  return {
    valid: false,
    reason: 'signature_mismatch',
    timestamp: parsed.timestamp,
  };
}

export function signWebhookPayload(
  payload: string | Buffer,
  secret: string,
  timestamp = Math.floor(Date.now() / 1000),
): string {
  const body = Buffer.isBuffer(payload) ? payload : Buffer.from(payload, 'utf8');
  const digest = createHmac('sha256', secret)
    .update(Buffer.concat([Buffer.from(`${timestamp}.`, 'utf8'), body]))
    .digest('hex');
  return `t=${timestamp},v1=${digest}`;
}
