import { randomBytes } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import {
  type ContractEventData,
  type Network,
  type PaymentData,
  type RelayEvent,
  type RelayEventType,
  type SourceType,
} from '@stellar-relay/shared';
import { PrismaService } from '../prisma/prisma.service';

export interface CanonicalEventInput {
  network: Network;
  sourceType: SourceType;
  type: RelayEventType;
  data: PaymentData | ContractEventData;
  ledger: number;
  txHash: string;
  pagingToken: string | null;
  contractId: string | null;
  eventName: string | null;
  occurredAt: Date;
  dedupeKey: string;
}

export interface FanoutResult {
  eventId: string;
  deliveryCount: number;
  duplicate: boolean;
  ignored: boolean;
}

@Injectable()
export class FanoutService {
  private readonly logger = new Logger(FanoutService.name);
  private readonly maxAttempts: number;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.maxAttempts = config.get<number>('DELIVERY_MAX_ATTEMPTS', 5);
  }

  async ingest(
    input: CanonicalEventInput,
    options: { persistWhenUnmatched?: boolean } = {},
  ): Promise<FanoutResult> {
    const eventId = `evt_${randomBytes(16).toString('hex')}`;
    const envelope: RelayEvent = {
      id: eventId,
      type: input.type,
      schemaVersion: 1,
      createdAt: input.occurredAt.toISOString(),
      data: input.data,
      provenance: {
        network: input.network,
        ledger: input.ledger,
        txHash: input.txHash,
        pagingToken: input.pagingToken,
        explorerUrl: `https://stellar.expert/explorer/${input.network}/tx/${input.txHash}`,
      },
    } as RelayEvent;

    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        enabled: true,
        network: input.network,
        sourceType: input.sourceType,
      },
      include: { endpoint: true },
    });

    const endpointIds = [
      ...new Set(
        subscriptions
          .filter(
            (subscription) =>
              subscription.endpoint.status === 'active' && this.matches(subscription, input),
          )
          .map((subscription) => subscription.endpointId),
      ),
    ];

    if (endpointIds.length === 0 && !options.persistWhenUnmatched) {
      return { eventId: '', deliveryCount: 0, duplicate: false, ignored: true };
    }

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const event = await tx.event.create({
          data: {
            id: eventId,
            dedupeKey: input.dedupeKey,
            network: input.network,
            sourceType: input.sourceType,
            ledger: input.ledger,
            txHash: input.txHash,
            pagingToken: input.pagingToken,
            contractId: input.contractId,
            eventName: input.eventName,
            occurredAt: input.occurredAt,
            payload: envelope as unknown as Prisma.InputJsonValue,
          },
        });

        if (endpointIds.length > 0) {
          await tx.delivery.createMany({
            data: endpointIds.map((endpointId) => ({
              eventId: event.id,
              endpointId,
              maxAttempts: this.maxAttempts,
              nextAttemptAt: new Date(),
            })),
          });
        }

        return { eventId: event.id, deliveryCount: endpointIds.length };
      });

      if (result.deliveryCount > 0) {
        this.logger.log(
          `Fanned out ${input.type} event ${result.eventId} to ${result.deliveryCount} endpoint(s)`,
        );
      }

      return { ...result, duplicate: false, ignored: false };
    } catch (error) {
      if (isUniqueViolation(error)) {
        const existing = await this.prisma.event.findUnique({
          where: { dedupeKey: input.dedupeKey },
          select: { id: true },
        });
        return {
          eventId: existing?.id ?? eventId,
          deliveryCount: 0,
          duplicate: true,
          ignored: false,
        };
      }
      throw error;
    }
  }

  private matches(
    subscription: {
      sourceType: SourceType;
      account: string | null;
      assetCode: string | null;
      assetIssuer: string | null;
      contractId: string | null;
      eventName: string | null;
    },
    input: CanonicalEventInput,
  ): boolean {
    if (input.sourceType === 'payment') {
      const data = input.data as PaymentData;
      if (
        subscription.account &&
        subscription.account !== data.from &&
        subscription.account !== data.to
      ) {
        return false;
      }
      if (subscription.assetCode && subscription.assetCode !== data.asset.code) {
        return false;
      }
      if (subscription.assetIssuer && subscription.assetIssuer !== data.asset.issuer) {
        return false;
      }
      return true;
    }

    const data = input.data as ContractEventData;
    if (subscription.contractId !== data.contractId) {
      return false;
    }
    if (subscription.eventName && subscription.eventName !== data.eventName) {
      return false;
    }
    return true;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}
