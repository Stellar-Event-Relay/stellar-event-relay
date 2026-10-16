import { randomBytes } from 'node:crypto';
import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  contractEventDataSchema,
  networkSchema,
  paymentDataSchema,
  type Network,
} from '@stellar-relay/shared';
import { z } from 'zod';
import { AdminGuard } from '../common/auth/auth.guards';
import { AuditService } from '../common/audit/audit.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { ZodValidationPipe } from '../common/http/zod-validation.pipe';
import { toTenantSummary } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';
import { FanoutService } from '../ingest/fanout.service';

const createTenantSchema = z.object({
  name: z.string().trim().min(1).max(80),
});

const simulateSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('payment.received'),
    network: networkSchema.default('testnet'),
    data: paymentDataSchema,
  }),
  z.object({
    type: z.literal('contract.event'),
    network: networkSchema.default('testnet'),
    data: contractEventDataSchema,
  }),
]);

type CreateTenantBody = z.infer<typeof createTenantSchema>;
type SimulateBody = z.infer<typeof simulateSchema>;

@ApiTags('admin')
@ApiSecurity('admin-token')
@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly fanout: FanoutService,
  ) {}

  @Post('tenants')
  @ApiOperation({ summary: 'Provision a tenant and return its API key once' })
  async createTenant(@Body(new ZodValidationPipe(createTenantSchema)) body: CreateTenantBody) {
    const { plaintext, hash, prefix } = this.crypto.generateApiKey();
    const tenant = await this.prisma.tenant.create({
      data: { name: body.name, apiKeyHash: hash, apiKeyPrefix: prefix },
    });
    return { data: { tenant: toTenantSummary(tenant), apiKey: plaintext } };
  }

  @Get('tenants')
  @ApiOperation({ summary: 'List provisioned tenants' })
  async listTenants() {
    const tenants = await this.prisma.tenant.findMany({ orderBy: { createdAt: 'desc' } });
    return { data: tenants.map(toTenantSummary) };
  }

  @Post('events/simulate')
  @ApiOperation({ summary: 'Ingest a synthetic event for local demos and end-to-end tests' })
  async simulate(@Body(new ZodValidationPipe(simulateSchema)) body: SimulateBody) {
    const network = body.network as Network;
    const now = new Date();
    const txHash = randomBytes(32).toString('hex');

    if (body.type === 'payment.received') {
      const result = await this.fanout.ingest(
        {
          network,
          sourceType: 'payment',
          type: 'payment.received',
          data: body.data,
          ledger: 0,
          txHash,
          pagingToken: null,
          contractId: null,
          eventName: null,
          occurredAt: now,
          dedupeKey: `simulate:${txHash}`,
        },
        { persistWhenUnmatched: true },
      );
      return { data: result };
    }

    const result = await this.fanout.ingest(
      {
        network,
        sourceType: 'contract_event',
        type: 'contract.event',
        data: body.data,
        ledger: 0,
        txHash,
        pagingToken: null,
        contractId: body.data.contractId,
        eventName: body.data.eventName,
        occurredAt: now,
        dedupeKey: `simulate:${txHash}`,
      },
      { persistWhenUnmatched: true },
    );
    return { data: result };
  }
}
