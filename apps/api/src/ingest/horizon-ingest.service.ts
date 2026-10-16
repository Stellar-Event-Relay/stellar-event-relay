import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Horizon } from '@stellar/stellar-sdk';
import type { Network, PaymentData } from '@stellar-relay/shared';
import { PrismaService } from '../prisma/prisma.service';
import { FanoutService } from './fanout.service';

interface HorizonPaymentRecord {
  id: string;
  paging_token: string;
  type: string;
  transaction_hash: string;
  transaction_successful?: boolean;
  created_at: string;
  from?: string;
  to?: string;
  amount?: string;
  asset_type?: string;
  asset_code?: string;
  asset_issuer?: string;
  source_amount?: string;
  source_asset_type?: string;
  source_asset_code?: string;
  source_asset_issuer?: string;
}

const PAGE_LIMIT = 200;
const MAX_PAGES_PER_TICK = 5;

@Injectable()
export class HorizonIngestService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(HorizonIngestService.name);
  private readonly enabled: boolean;
  private readonly pollIntervalMs: number;
  private readonly network: Network;
  private readonly startCursor?: string;
  private readonly horizonUrl: string;
  private server?: Horizon.Server;
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly fanout: FanoutService,
  ) {
    this.enabled = config.get<boolean>('INGEST_HORIZON_ENABLED', true);
    this.pollIntervalMs = config.get<number>('INGEST_POLL_INTERVAL_MS', 15_000);
    this.network = config.get<Network>('STELLAR_NETWORK', 'testnet');
    this.startCursor = config.get<string>('HORIZON_START_CURSOR') || undefined;
    this.horizonUrl = config.get<string>('HORIZON_URL', 'https://horizon-testnet.stellar.org');
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.log('Horizon ingest disabled');
      return;
    }
    this.timer = setInterval(() => {
      void this.runOnce();
    }, this.pollIntervalMs);
    this.timer.unref?.();
    this.logger.log(`Horizon ingest polling every ${this.pollIntervalMs}ms`);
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
      let cursor = await this.ensureCheckpoint(server);
      for (let pageNumber = 0; pageNumber < MAX_PAGES_PER_TICK; pageNumber += 1) {
        const page = await server.payments().cursor(cursor).order('asc').limit(PAGE_LIMIT).call();
        const records = page.records as unknown as HorizonPaymentRecord[];
        for (const record of records) {
          await this.handleRecord(record);
        }
        const last = records[records.length - 1];
        if (!last) {
          break;
        }
        cursor = last.paging_token;
        await this.saveCursor(cursor);
        if (records.length < PAGE_LIMIT) {
          break;
        }
      }
    } catch (error) {
      this.logger.error(
        `Horizon poll failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      this.running = false;
    }
  }

  private async ensureServer(): Promise<Horizon.Server> {
    if (!this.server) {
      const { Horizon } = await import('@stellar/stellar-sdk');
      this.server = new Horizon.Server(this.horizonUrl);
    }
    return this.server;
  }

  private checkpointKey(): string {
    return `horizon:${this.network}:payments`;
  }

  private async ensureCheckpoint(server: Horizon.Server): Promise<string> {
    const key = this.checkpointKey();
    const existing = await this.prisma.ingestCheckpoint.findUnique({
      where: { streamKey: key },
    });
    if (existing) {
      return existing.cursor;
    }

    let cursor = this.startCursor;
    if (!cursor) {
      const latest = await server.payments().order('desc').limit(1).call();
      const record = (latest.records as unknown as HorizonPaymentRecord[])[0];
      cursor = record?.paging_token ?? '0';
    }
    await this.saveCursor(cursor);
    this.logger.log(`Starting Horizon ingest at cursor ${cursor}`);
    return cursor;
  }

  private async saveCursor(cursor: string): Promise<void> {
    await this.prisma.ingestCheckpoint.upsert({
      where: { streamKey: this.checkpointKey() },
      create: { streamKey: this.checkpointKey(), cursor },
      update: { cursor },
    });
  }

  private async handleRecord(record: HorizonPaymentRecord): Promise<void> {
    if (record.type !== 'payment' || record.transaction_successful === false) {
      return;
    }
    if (!record.from || !record.to || !record.amount) {
      return;
    }

    const asset = assetOf(record.asset_type, record.asset_code, record.asset_issuer);
    if (!asset) {
      this.logger.warn(`Skipping payment ${record.id} with unsupported asset type`);
      return;
    }

    const data: PaymentData = {
      from: record.from,
      to: record.to,
      amount: record.amount,
      asset,
      operationType: record.type,
      memo: null,
      memoType: null,
      ...(record.source_amount && record.source_asset_type
        ? {
            sourceAmount: record.source_amount,
            sourceAsset:
              assetOf(
                record.source_asset_type,
                record.source_asset_code,
                record.source_asset_issuer,
              ) ?? undefined,
          }
        : {}),
    };

    await this.fanout.ingest({
      network: this.network,
      sourceType: 'payment',
      type: 'payment.received',
      data,
      ledger: ledgerFromPagingToken(record.paging_token),
      txHash: record.transaction_hash,
      pagingToken: record.paging_token,
      contractId: null,
      eventName: null,
      occurredAt: new Date(record.created_at),
      dedupeKey: `horizon:${this.network}:${record.paging_token}`,
    });
  }
}

function assetOf(
  type: string | undefined,
  code: string | undefined,
  issuer: string | undefined,
): PaymentData['asset'] | null {
  if (type === 'native') {
    return { code: 'XLM', issuer: null };
  }
  if (!type || !code) {
    return null;
  }
  return { code, issuer: issuer ?? null };
}

function ledgerFromPagingToken(token: string): number {
  try {
    return Number(BigInt(token) >> 32n);
  } catch {
    return 0;
  }
}
