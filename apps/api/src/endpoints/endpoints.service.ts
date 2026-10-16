import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import {
  subscriptionInputSchema,
  type CreateEndpointInput,
  type RelayEvent,
  type SubscriptionInput,
  type UpdateEndpointInput,
  type UpdateSubscriptionInput,
} from '@stellar-relay/shared';
import { AuditService } from '../common/audit/audit.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { ApiError } from '../common/http/api-error';
import { assertSafeWebhookUrl, type UrlSafetyOptions } from '../common/security/webhook-url';
import { toEndpointSummary, toSubscriptionSummary } from '../common/serializers';
import { WebhookSender } from '../common/webhook/webhook-sender';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EndpointsService {
  private readonly safety: UrlSafetyOptions;

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly sender: WebhookSender,
    config: ConfigService,
  ) {
    this.safety = {
      allowHttp: config.get<boolean>('ALLOW_HTTP_WEBHOOKS', false),
      allowPrivate: config.get<boolean>('ALLOW_PRIVATE_WEBHOOKS', false),
    };
  }

  async list(tenantId: string) {
    const endpoints = await this.prisma.endpoint.findMany({
      where: { tenantId },
      include: { subscriptions: { orderBy: { createdAt: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return endpoints.map(toEndpointSummary);
  }

  async get(tenantId: string, id: string) {
    const endpoint = await this.prisma.endpoint.findFirst({
      where: { id, tenantId },
      include: { subscriptions: { orderBy: { createdAt: 'asc' } } },
    });
    if (!endpoint) {
      throw ApiError.notFound('endpoint_not_found', 'Endpoint not found');
    }
    return toEndpointSummary(endpoint);
  }

  async create(tenantId: string, input: CreateEndpointInput) {
    const url = await assertSafeWebhookUrl(input.url, this.safety);
    const secret = this.crypto.generateWebhookSecret();
    const endpoint = await this.prisma.endpoint.create({
      data: {
        tenantId,
        name: input.name,
        url: url.toString(),
        description: input.description ?? null,
        secretCiphertext: this.crypto.encryptWebhookSecret(secret),
        secretPrefix: secret.slice(0, 12),
        subscriptions: input.subscriptions
          ? { create: input.subscriptions.map((item) => this.subscriptionData(item)) }
          : undefined,
      },
      include: { subscriptions: { orderBy: { createdAt: 'asc' } } },
    });

    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'endpoint.created',
      targetType: 'endpoint',
      targetId: endpoint.id,
      metadata: { name: endpoint.name, url: endpoint.url },
    });

    return {
      ...toEndpointSummary(endpoint),
      secret,
    };
  }

  async update(tenantId: string, id: string, input: UpdateEndpointInput) {
    const existing = await this.requireEndpoint(tenantId, id);
    if (input.url) {
      const url = await assertSafeWebhookUrl(input.url, this.safety);
      input = { ...input, url: url.toString() };
    }

    const endpoint = await this.prisma.endpoint.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        url: input.url,
        description: input.description,
        status: input.status,
      },
      include: { subscriptions: { orderBy: { createdAt: 'asc' } } },
    });

    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'endpoint.updated',
      targetType: 'endpoint',
      targetId: endpoint.id,
      metadata: { fields: Object.keys(input) },
    });

    return toEndpointSummary(endpoint);
  }

  async remove(tenantId: string, id: string) {
    const endpoint = await this.requireEndpoint(tenantId, id);
    await this.prisma.endpoint.delete({ where: { id: endpoint.id } });
    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'endpoint.deleted',
      targetType: 'endpoint',
      targetId: endpoint.id,
      metadata: { name: endpoint.name },
    });
    return { id: endpoint.id, deleted: true };
  }

  async rotateSecret(tenantId: string, id: string) {
    const endpoint = await this.requireEndpoint(tenantId, id);
    const secret = this.crypto.generateWebhookSecret();
    await this.prisma.endpoint.update({
      where: { id: endpoint.id },
      data: {
        secretCiphertext: this.crypto.encryptWebhookSecret(secret),
        secretPrefix: secret.slice(0, 12),
      },
    });

    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'endpoint.secret_rotated',
      targetType: 'endpoint',
      targetId: endpoint.id,
    });

    return { id: endpoint.id, secret };
  }

  async sendTest(tenantId: string, id: string) {
    const endpoint = await this.requireEndpoint(tenantId, id);
    const secret = this.crypto.decryptWebhookSecret(endpoint.secretCiphertext);
    const event = buildTestEvent();
    const result = await this.sender.send({
      url: endpoint.url,
      secret,
      event,
      deliveryId: `dlv_test_${randomBytes(8).toString('hex')}`,
      attemptNumber: 1,
    });

    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'endpoint.test_sent',
      targetType: 'endpoint',
      targetId: endpoint.id,
      metadata: { ok: result.ok, status: result.status, outcome: result.outcome },
    });

    return {
      eventId: event.id,
      ok: result.ok,
      outcome: result.outcome,
      status: result.status,
      error: result.error,
      durationMs: result.durationMs,
    };
  }

  async listSubscriptions(tenantId: string, endpointId: string) {
    const endpoint = await this.prisma.endpoint.findFirst({
      where: { id: endpointId, tenantId },
      include: { subscriptions: { orderBy: { createdAt: 'asc' } } },
    });
    if (!endpoint) {
      throw ApiError.notFound('endpoint_not_found', 'Endpoint not found');
    }
    return endpoint.subscriptions.map(toSubscriptionSummary);
  }

  async createSubscription(tenantId: string, endpointId: string, input: SubscriptionInput) {
    await this.requireEndpoint(tenantId, endpointId);
    const subscription = await this.prisma.subscription.create({
      data: { endpointId, ...this.subscriptionData(input) },
    });
    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'subscription.created',
      targetType: 'subscription',
      targetId: subscription.id,
      metadata: { endpointId, sourceType: subscription.sourceType },
    });
    return toSubscriptionSummary(subscription);
  }

  async updateSubscription(
    tenantId: string,
    endpointId: string,
    subscriptionId: string,
    input: UpdateSubscriptionInput,
  ) {
    await this.requireEndpoint(tenantId, endpointId);
    const existing = await this.prisma.subscription.findFirst({
      where: { id: subscriptionId, endpointId },
    });
    if (!existing) {
      throw ApiError.notFound('subscription_not_found', 'Subscription not found');
    }

    const merged = {
      sourceType: input.sourceType ?? existing.sourceType,
      network: input.network ?? existing.network,
      account: input.account !== undefined ? input.account : existing.account,
      assetCode: input.assetCode !== undefined ? input.assetCode : existing.assetCode,
      assetIssuer: input.assetIssuer !== undefined ? input.assetIssuer : existing.assetIssuer,
      contractId: input.contractId !== undefined ? input.contractId : existing.contractId,
      eventName: input.eventName !== undefined ? input.eventName : existing.eventName,
      enabled: input.enabled ?? existing.enabled,
    };

    const parsed = subscriptionInputSchema.safeParse(merged);
    if (!parsed.success) {
      throw ApiError.badRequest(
        'validation_error',
        'The updated subscription would be invalid',
        parsed.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      );
    }

    const subscription = await this.prisma.subscription.update({
      where: { id: existing.id },
      data: this.subscriptionData(parsed.data),
    });
    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'subscription.updated',
      targetType: 'subscription',
      targetId: subscription.id,
      metadata: { fields: Object.keys(input) },
    });
    return toSubscriptionSummary(subscription);
  }

  async removeSubscription(tenantId: string, endpointId: string, subscriptionId: string) {
    await this.requireEndpoint(tenantId, endpointId);
    const existing = await this.prisma.subscription.findFirst({
      where: { id: subscriptionId, endpointId },
    });
    if (!existing) {
      throw ApiError.notFound('subscription_not_found', 'Subscription not found');
    }
    await this.prisma.subscription.delete({ where: { id: existing.id } });
    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'subscription.deleted',
      targetType: 'subscription',
      targetId: existing.id,
      metadata: { endpointId },
    });
    return { id: existing.id, deleted: true };
  }

  private async requireEndpoint(tenantId: string, id: string) {
    const endpoint = await this.prisma.endpoint.findFirst({ where: { id, tenantId } });
    if (!endpoint) {
      throw ApiError.notFound('endpoint_not_found', 'Endpoint not found');
    }
    return endpoint;
  }

  private subscriptionData(
    input: SubscriptionInput,
  ): Prisma.SubscriptionUncheckedCreateWithoutEndpointInput {
    return {
      sourceType: input.sourceType,
      network: input.network ?? 'testnet',
      account: input.sourceType === 'payment' ? (input.account ?? null) : null,
      assetCode: input.sourceType === 'payment' ? (input.assetCode ?? null) : null,
      assetIssuer: input.sourceType === 'payment' ? (input.assetIssuer ?? null) : null,
      contractId: input.sourceType === 'contract_event' ? (input.contractId ?? null) : null,
      eventName: input.sourceType === 'contract_event' ? (input.eventName ?? null) : null,
      enabled: input.enabled ?? true,
    };
  }
}

function buildTestEvent(): RelayEvent {
  return {
    id: `evt_test_${randomBytes(8).toString('hex')}`,
    type: 'payment.received',
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    data: {
      from: `G${'A'.repeat(55)}`,
      to: `G${'B'.repeat(55)}`,
      amount: '1.0000000',
      asset: { code: 'XLM', issuer: null },
      operationType: 'payment',
      memo: null,
      memoType: null,
    },
    provenance: {
      network: 'testnet',
      ledger: 0,
      txHash: '0'.repeat(64),
      pagingToken: null,
      explorerUrl: `https://stellar.expert/explorer/testnet/tx/${'0'.repeat(64)}`,
    },
  };
}
