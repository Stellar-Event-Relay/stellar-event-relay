import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RelayEvent } from '@stellar-relay/shared';
import { AuditService } from '../common/audit/audit.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { WebhookSender } from '../common/webhook/webhook-sender';
import { PrismaService } from '../prisma/prisma.service';

interface ClaimedDelivery {
  id: string;
}

@Injectable()
export class DeliveryWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeliveryWorker.name);
  private readonly enabled: boolean;
  private readonly pollIntervalMs: number;
  private readonly retryDelays: number[];
  private readonly batchSize = 5;
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly sender: WebhookSender,
    private readonly audit: AuditService,
    config: ConfigService,
  ) {
    this.enabled = config.get<boolean>('DELIVERY_WORKER_ENABLED', true);
    this.pollIntervalMs = config.get<number>('DELIVERY_POLL_INTERVAL_MS', 2_000);
    this.retryDelays = config.get<number[]>(
      'DELIVERY_RETRY_DELAYS_MS',
      [30_000, 120_000, 600_000, 3_600_000, 21_600_000],
    );
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.log('Delivery worker disabled');
      return;
    }
    this.timer = setInterval(() => {
      void this.tick();
    }, this.pollIntervalMs);
    this.timer.unref?.();
    this.logger.log(`Delivery worker polling every ${this.pollIntervalMs}ms`);
    void this.tick();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  async tick(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      await this.recoverStale();
      const claimed = await this.claimBatch();
      await Promise.all(claimed.map((delivery) => this.deliver(delivery.id)));
    } catch (error) {
      this.logger.error(
        `Delivery tick failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.running = false;
    }
  }

  private async recoverStale(): Promise<void> {
    const recovered = await this.prisma.$executeRaw`
      UPDATE deliveries
      SET status = CASE
          WHEN attempt_count >= max_attempts THEN 'dead'::"delivery_status"
          ELSE 'retrying'::"delivery_status"
        END,
        locked_at = NULL,
        next_attempt_at = now(),
        updated_at = now()
      WHERE status = 'delivering'::"delivery_status"
        AND locked_at IS NOT NULL
        AND locked_at < now() - interval '5 minutes'
    `;
    if (recovered > 0) {
      this.logger.warn(`Recovered ${recovered} stale deliveries`);
    }
  }

  private async claimBatch(): Promise<ClaimedDelivery[]> {
    return this.prisma.$queryRaw<ClaimedDelivery[]>`
      UPDATE deliveries
      SET status = 'delivering'::"delivery_status",
          locked_at = now(),
          updated_at = now()
      WHERE id IN (
        SELECT d.id
        FROM deliveries d
        JOIN endpoints e ON e.id = d.endpoint_id
        WHERE d.status IN ('pending'::"delivery_status", 'retrying'::"delivery_status")
          AND d.next_attempt_at <= now()
          AND e.status = 'active'::"endpoint_status"
        ORDER BY d.next_attempt_at ASC
        LIMIT ${this.batchSize}
        FOR UPDATE OF d SKIP LOCKED
      )
      RETURNING id
    `;
  }

  private async deliver(deliveryId: string): Promise<void> {
    const delivery = await this.prisma.delivery.findUnique({
      where: { id: deliveryId },
      include: { event: true, endpoint: true },
    });
    if (!delivery) {
      return;
    }
    if (delivery.endpoint.status !== 'active') {
      await this.prisma.delivery.update({
        where: { id: delivery.id },
        data: { status: 'pending', lockedAt: null, nextAttemptAt: new Date() },
      });
      return;
    }

    const attemptNumber = delivery.attemptCount + 1;
    let secret: string;
    try {
      secret = this.crypto.decryptWebhookSecret(delivery.endpoint.secretCiphertext);
    } catch (error) {
      await this.fail(
        delivery,
        delivery.endpoint.tenantId,
        attemptNumber,
        error instanceof Error ? error.message : 'Unable to decrypt endpoint secret',
        null,
        'network_error',
        0,
      );
      return;
    }

    const result = await this.sender.send({
      url: delivery.endpoint.url,
      secret,
      event: delivery.event.payload as unknown as RelayEvent,
      deliveryId: delivery.id,
      attemptNumber,
    });

    if (result.ok) {
      await this.prisma.$transaction([
        this.prisma.delivery.update({
          where: { id: delivery.id },
          data: {
            status: 'succeeded',
            attemptCount: attemptNumber,
            lockedAt: null,
            lastError: null,
            lastResponseStatus: result.status,
            lastDurationMs: result.durationMs,
          },
        }),
        this.prisma.deliveryAttempt.create({
          data: {
            deliveryId: delivery.id,
            attemptNumber,
            outcome: 'succeeded',
            responseStatus: result.status,
            responseBody: result.body,
            errorMessage: null,
            durationMs: result.durationMs,
          },
        }),
      ]);
      return;
    }

    await this.fail(
      delivery,
      delivery.endpoint.tenantId,
      attemptNumber,
      result.error ?? 'Delivery failed',
      result.status,
      result.outcome,
      result.durationMs,
      result.body,
    );
  }

  private async fail(
    delivery: {
      id: string;
      eventId: string;
      endpointId: string;
      attemptCount: number;
      maxAttempts: number;
    },
    tenantId: string,
    attemptNumber: number,
    error: string,
    status: number | null,
    outcome: 'http_error' | 'timeout' | 'network_error',
    durationMs: number,
    responseBody: string | null = null,
  ): Promise<void> {
    const exhausted = attemptNumber >= delivery.maxAttempts;
    const delay =
      this.retryDelays[Math.min(attemptNumber - 1, this.retryDelays.length - 1)] ?? 30_000;

    await this.prisma.$transaction([
      this.prisma.delivery.update({
        where: { id: delivery.id },
        data: {
          status: exhausted ? 'dead' : 'retrying',
          attemptCount: attemptNumber,
          lockedAt: null,
          lastError: error,
          lastResponseStatus: status,
          lastDurationMs: durationMs,
          nextAttemptAt: new Date(Date.now() + delay),
        },
      }),
      this.prisma.deliveryAttempt.create({
        data: {
          deliveryId: delivery.id,
          attemptNumber,
          outcome,
          responseStatus: status,
          responseBody,
          errorMessage: error,
          durationMs,
        },
      }),
    ]);

    if (exhausted) {
      this.logger.warn(
        `Delivery ${delivery.id} moved to dead letter after ${attemptNumber} attempts`,
      );
      await this.audit
        .record({
          tenantId,
          actor: 'system:delivery-worker',
          action: 'delivery.dead_lettered',
          targetType: 'delivery',
          targetId: delivery.id,
          metadata: { error, attempts: attemptNumber },
        })
        .catch(() => undefined);
    }
  }
}
