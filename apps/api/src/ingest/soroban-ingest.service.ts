import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { rpc } from '@stellar/stellar-sdk';
import type { ContractEventData, Network } from '@stellar-relay/shared';
import { PrismaService } from '../prisma/prisma.service';
import { FanoutService } from './fanout.service';

const PAGE_LIMIT = 100;
const MAX_PAGES_PER_TICK = 5;

@Injectable()
export class SorobanIngestService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SorobanIngestService.name);
  private readonly enabled: boolean;
  private readonly pollIntervalMs: number;
  private readonly network: Network;
  private readonly rpcUrl: string;
  private server?: rpc.Server;
  private sdkPromise?: Promise<typeof import('@stellar/stellar-sdk')>;
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly fanout: FanoutService,
  ) {
    this.enabled = config.get<boolean>('INGEST_SOROBAN_ENABLED', true);
    this.pollIntervalMs = config.get<number>('INGEST_POLL_INTERVAL_MS', 15_000);
    this.network = config.get<Network>('STELLAR_NETWORK', 'testnet');
    this.rpcUrl = config.get<string>('SOROBAN_RPC_URL', 'https://soroban-testnet.stellar.org');
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.log('Soroban ingest disabled');
      return;
    }
    this.timer = setInterval(() => {
      void this.runOnce();
    }, this.pollIntervalMs);
    this.timer.unref?.();
    this.logger.log(`Soroban ingest polling every ${this.pollIntervalMs}ms`);
    void this.runOnce();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  async runOnce(): Promise<void> {
    if (this.running) {
      return;
    }
    this.running = true;
    try {
      const server = await this.ensureServer();
      const contractIds = await this.subscribedContracts();
      if (contractIds.length === 0) {
        return;
      }

      const key = this.checkpointKey();
      const existing = await this.prisma.ingestCheckpoint.findUnique({
        where: { streamKey: key },
      });

      let cursor: string | undefined = existing?.cursor;
      let startLedger: number | undefined;
      if (!cursor) {
        const latest = await server.getLatestLedger();
        startLedger = Math.max(1, latest.sequence - 1);
      }

      for (let pageNumber = 0; pageNumber < MAX_PAGES_PER_TICK; pageNumber += 1) {
        const response = await server.getEvents({
          filters: [{ type: 'contract', contractIds }],
          limit: PAGE_LIMIT,
          ...(cursor ? { cursor } : { startLedger: startLedger ?? 1 }),
        });

        for (const event of response.events) {
          await this.handleEvent(event, contractIds);
        }

        if (!response.cursor || response.cursor === cursor) {
          break;
        }
        cursor = response.cursor;
        await this.prisma.ingestCheckpoint.upsert({
          where: { streamKey: key },
          create: { streamKey: key, cursor },
          update: { cursor },
        });
        if (response.events.length < PAGE_LIMIT) {
          break;
        }
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Soroban poll failed: ${message}`);
      if (/cursor|startLedger|ledger range|retention/i.test(message)) {
        await this.prisma.ingestCheckpoint
          .delete({ where: { streamKey: this.checkpointKey() } })
          .catch(() => undefined);
      }
    } finally {
      this.running = false;
    }
  }

  private checkpointKey(): string {
    return `soroban:${this.network}:contract-events`;
  }

  private async ensureServer(): Promise<rpc.Server> {
    if (!this.server) {
      const sdk = await this.sdk();
      this.server = new sdk.rpc.Server(this.rpcUrl);
    }
    return this.server;
  }

  private sdk(): Promise<typeof import('@stellar/stellar-sdk')> {
    this.sdkPromise ??= import('@stellar/stellar-sdk');
    return this.sdkPromise;
  }

  private async subscribedContracts(): Promise<string[]> {
    const subscriptions = await this.prisma.subscription.findMany({
      where: {
        network: this.network,
        sourceType: 'contract_event',
        enabled: true,
        contractId: { not: null },
        endpoint: { status: 'active' },
      },
      select: { contractId: true },
      distinct: ['contractId'],
    });
    return subscriptions
      .map((subscription) => subscription.contractId)
      .filter((contractId): contractId is string => Boolean(contractId));
  }

  private async handleEvent(event: rpc.Api.EventResponse, contractIds: string[]): Promise<void> {
    const contractId = event.contractId ? String(event.contractId) : '';
    if (!contractId || !contractIds.includes(contractId)) {
      return;
    }

    const sdk = await this.sdk();
    const topics = event.topic.map((topic) => jsonSafe(sdk.scValToNative(topic)));
    const value = jsonSafe(sdk.scValToNative(event.value));
    const eventName = typeof topics[0] === 'string' ? topics[0] : null;

    const data: ContractEventData = {
      contractId,
      eventName,
      topics,
      value,
      inSuccessfulContractCall: event.inSuccessfulContractCall ?? true,
      rawTopics: event.topic.map((topic) => topic.toXDR('base64')),
      rawValue: event.value.toXDR('base64'),
    };

    await this.fanout.ingest({
      network: this.network,
      sourceType: 'contract_event',
      type: 'contract.event',
      data,
      ledger: event.ledger,
      txHash: event.txHash,
      pagingToken: event.id,
      contractId,
      eventName,
      occurredAt: new Date(event.ledgerClosedAt),
      dedupeKey: `soroban:${this.network}:${event.id}`,
    });
  }
}

function jsonSafe(value: unknown): unknown {
  if (typeof value === 'bigint') {
    return value.toString();
  }
  if (value instanceof Uint8Array) {
    return Buffer.from(value).toString('base64');
  }
  if (Array.isArray(value)) {
    return value.map(jsonSafe);
  }
  if (value && typeof value === 'object') {
    if (value instanceof Map) {
      return Object.fromEntries(
        [...value.entries()].map(([key, item]) => [String(key), jsonSafe(item)]),
      );
    }
    if (value instanceof Set) {
      return [...value.values()].map(jsonSafe);
    }
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, jsonSafe(item)]),
    );
  }
  return value;
}
