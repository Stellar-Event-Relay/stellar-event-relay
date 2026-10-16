import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ATTEMPT_HEADER,
  DELIVERY_ID_HEADER,
  EVENT_ID_HEADER,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  type RelayEvent,
} from '@stellar-relay/shared';
import { signWebhookPayload } from '@stellar-relay/sdk';

export interface WebhookSendInput {
  url: string;
  secret: string;
  event: RelayEvent;
  deliveryId: string;
  attemptNumber: number;
}

export type WebhookSendResult =
  | {
      ok: true;
      outcome: 'succeeded';
      status: number;
      body: string | null;
      error: null;
      durationMs: number;
    }
  | {
      ok: false;
      outcome: 'http_error' | 'timeout' | 'network_error';
      status: number | null;
      body: string | null;
      error: string;
      durationMs: number;
    };

@Injectable()
export class WebhookSender {
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.timeoutMs = config.get<number>('WEBHOOK_TIMEOUT_MS', 10_000);
  }

  async send(input: WebhookSendInput): Promise<WebhookSendResult> {
    const startedAt = Date.now();
    const body = JSON.stringify(input.event);
    const timestamp = Math.floor(startedAt / 1000);
    const signature = signWebhookPayload(body, input.secret, timestamp);

    try {
      const response = await fetch(input.url, {
        method: 'POST',
        redirect: 'manual',
        signal: AbortSignal.timeout(this.timeoutMs),
        headers: {
          'content-type': 'application/json',
          'user-agent':
            'StellarEventRelay/0.1 (+https://github.com/OluRemiFour/stellar-event-relay)',
          [SIGNATURE_HEADER]: signature,
          [TIMESTAMP_HEADER]: String(timestamp),
          [DELIVERY_ID_HEADER]: input.deliveryId,
          [EVENT_ID_HEADER]: input.event.id,
          [ATTEMPT_HEADER]: String(input.attemptNumber),
        },
        body,
      });

      const responseText = await response.text();
      const truncated =
        responseText.length > 2048 ? `${responseText.slice(0, 2048)}…` : responseText;
      const ok = response.status >= 200 && response.status < 300;

      if (ok) {
        return {
          ok: true,
          outcome: 'succeeded',
          status: response.status,
          body: truncated || null,
          error: null,
          durationMs: Date.now() - startedAt,
        };
      }

      return {
        ok: false,
        outcome: 'http_error',
        status: response.status,
        body: truncated || null,
        error: `Endpoint responded with HTTP ${response.status}`,
        durationMs: Date.now() - startedAt,
      };
    } catch (error) {
      const isTimeout =
        error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
      return {
        ok: false,
        outcome: isTimeout ? 'timeout' : 'network_error',
        status: null,
        body: null,
        error: isTimeout
          ? `Request timed out after ${this.timeoutMs}ms`
          : error instanceof Error
            ? error.message
            : 'Unknown network error',
        durationMs: Date.now() - startedAt,
      };
    }
  }
}
