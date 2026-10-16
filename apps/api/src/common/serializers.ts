import type {
  AuditLogSummary,
  ContractEventData,
  DeliveryAttemptSummary,
  DeliveryDetail,
  DeliverySummary,
  EndpointSummary,
  EventSummary,
  PaymentData,
  SubscriptionSummary,
  TenantSummary,
} from '@stellar-relay/shared';
import type {
  AuditLog,
  Delivery,
  DeliveryAttempt,
  Endpoint,
  Event,
  Subscription,
  Tenant,
} from '@prisma/client';

export function toTenantSummary(tenant: Tenant): TenantSummary {
  return {
    id: tenant.id,
    name: tenant.name,
    apiKeyPrefix: tenant.apiKeyPrefix,
    createdAt: tenant.createdAt.toISOString(),
  };
}

export function toSubscriptionSummary(subscription: Subscription): SubscriptionSummary {
  return {
    id: subscription.id,
    endpointId: subscription.endpointId,
    sourceType: subscription.sourceType,
    network: subscription.network,
    account: subscription.account,
    assetCode: subscription.assetCode,
    assetIssuer: subscription.assetIssuer,
    contractId: subscription.contractId,
    eventName: subscription.eventName,
    enabled: subscription.enabled,
    createdAt: subscription.createdAt.toISOString(),
  };
}

export function toEndpointSummary(
  endpoint: Endpoint & { subscriptions?: Subscription[] },
): EndpointSummary {
  return {
    id: endpoint.id,
    name: endpoint.name,
    url: endpoint.url,
    description: endpoint.description,
    status: endpoint.status,
    secretPrefix: endpoint.secretPrefix,
    createdAt: endpoint.createdAt.toISOString(),
    updatedAt: endpoint.updatedAt.toISOString(),
    ...(endpoint.subscriptions
      ? { subscriptions: endpoint.subscriptions.map(toSubscriptionSummary) }
      : {}),
  };
}

export function toEventSummary(event: Event): EventSummary {
  const payload = event.payload as {
    data?: PaymentData | ContractEventData;
  } | null;
  return {
    id: event.id,
    type: event.sourceType === 'payment' ? 'payment.received' : 'contract.event',
    network: event.network,
    sourceType: event.sourceType,
    ledger: event.ledger,
    txHash: event.txHash,
    contractId: event.contractId,
    occurredAt: event.occurredAt.toISOString(),
    createdAt: event.createdAt.toISOString(),
    data: (payload?.data ?? {}) as PaymentData | ContractEventData,
  };
}

type DeliveryWithRelations = Delivery & {
  event?: Event | null;
  endpoint?: Pick<Endpoint, 'id' | 'name' | 'url'> | null;
  attempts?: DeliveryAttempt[];
};

export function toDeliverySummary(delivery: DeliveryWithRelations): DeliverySummary {
  return {
    id: delivery.id,
    eventId: delivery.eventId,
    endpointId: delivery.endpointId,
    status: delivery.status,
    attemptCount: delivery.attemptCount,
    maxAttempts: delivery.maxAttempts,
    generation: delivery.generation,
    nextAttemptAt: delivery.nextAttemptAt.toISOString(),
    lastError: delivery.lastError,
    lastResponseStatus: delivery.lastResponseStatus,
    lastDurationMs: delivery.lastDurationMs,
    createdAt: delivery.createdAt.toISOString(),
    updatedAt: delivery.updatedAt.toISOString(),
    ...(delivery.event ? { event: toEventSummary(delivery.event) } : {}),
    ...(delivery.endpoint
      ? {
          endpoint: {
            id: delivery.endpoint.id,
            name: delivery.endpoint.name,
            url: delivery.endpoint.url,
          },
        }
      : {}),
  };
}

export function toDeliveryAttemptSummary(attempt: DeliveryAttempt): DeliveryAttemptSummary {
  return {
    id: attempt.id,
    attemptNumber: attempt.attemptNumber,
    outcome: attempt.outcome,
    responseStatus: attempt.responseStatus,
    responseBody: attempt.responseBody,
    errorMessage: attempt.errorMessage,
    durationMs: attempt.durationMs,
    createdAt: attempt.createdAt.toISOString(),
  };
}

export function toDeliveryDetail(delivery: DeliveryWithRelations): DeliveryDetail {
  return {
    ...toDeliverySummary(delivery),
    attempts: (delivery.attempts ?? []).map(toDeliveryAttemptSummary),
  };
}

export function toAuditLogSummary(log: AuditLog): AuditLogSummary {
  return {
    id: log.id,
    actor: log.actor,
    action: log.action,
    targetType: log.targetType,
    targetId: log.targetId,
    metadata: log.metadata,
    createdAt: log.createdAt.toISOString(),
  };
}
