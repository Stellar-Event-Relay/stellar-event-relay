import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { API_KEY_PREFIX, WEBHOOK_SECRET_PREFIX } from '@stellar-relay/shared';

const AAD = Buffer.from('stellar-event-relay:webhook-secret:v1', 'utf8');

export interface GeneratedApiKey {
  plaintext: string;
  hash: string;
  prefix: string;
}

@Injectable()
export class CryptoService {
  private readonly pepper: string;
  private readonly encryptionKey: Buffer;

  constructor(config: ConfigService) {
    this.pepper = config.getOrThrow<string>('API_KEY_PEPPER');
    this.encryptionKey = Buffer.from(config.getOrThrow<string>('ENCRYPTION_KEY'), 'base64');
    if (this.encryptionKey.length !== 32) {
      throw new Error('ENCRYPTION_KEY must decode to exactly 32 bytes');
    }
  }

  generateApiKey(): GeneratedApiKey {
    const plaintext = `${API_KEY_PREFIX}${randomBytes(32).toString('base64url')}`;
    return {
      plaintext,
      hash: this.hashApiKey(plaintext),
      prefix: plaintext.slice(0, 12),
    };
  }

  hashApiKey(apiKey: string): string {
    return createHmac('sha256', this.pepper).update(apiKey, 'utf8').digest('hex');
  }

  generateWebhookSecret(): string {
    return `${WEBHOOK_SECRET_PREFIX}${randomBytes(32).toString('base64url')}`;
  }

  encryptWebhookSecret(secret: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    cipher.setAAD(AAD);
    const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return [
      'v1',
      iv.toString('base64url'),
      tag.toString('base64url'),
      ciphertext.toString('base64url'),
    ].join('.');
  }

  decryptWebhookSecret(payload: string): string {
    const [version, rawIv, rawTag, rawCiphertext] = payload.split('.');
    if (version !== 'v1' || !rawIv || !rawTag || !rawCiphertext) {
      throw new Error('Unsupported webhook secret format');
    }
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        this.encryptionKey,
        Buffer.from(rawIv, 'base64url'),
      );
      decipher.setAAD(AAD);
      decipher.setAuthTag(Buffer.from(rawTag, 'base64url'));
      return Buffer.concat([
        decipher.update(Buffer.from(rawCiphertext, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new Error('Unable to decrypt webhook secret');
    }
  }
}

export function timingSafeStringEqual(left: string, right: string): boolean {
  const a = createHash('sha256').update(left, 'utf8').digest();
  const b = createHash('sha256').update(right, 'utf8').digest();
  return timingSafeEqual(a, b);
}
