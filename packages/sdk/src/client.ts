import type {
  AuditLogSummary,
  CreateEndpointInput,
  DeliveryDetail,
  DeliverySummary,
  EndpointCreated,
  EndpointSummary,
  EventSummary,
  Paginated,
  RelayEvent,
  ReplayDeliveriesInput,
  StatsSummary,
  SubscriptionInput,
  SubscriptionSummary,
  TenantSummary,
  UpdateEndpointInput,
  UpdateSubscriptionInput,
} from '@stellar-relay/shared';

export interface RelayClientOptions {
  baseUrl: string;
  apiKey: string;
  fetch?: typeof fetch;
}

export interface ListDeliveriesParams {
  limit?: number;
  cursor?: string;
  status?: string;
  endpointId?: string;
}

export interface ListEventsParams {
  limit?: number;
  cursor?: string;
  type?: string;
}

export class RelayApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'RelayApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  data: T;
}

interface ApiErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  message?: string;
}

export class RelayClient {
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: RelayClientOptions) {
    if (!options.baseUrl) {
      throw new Error('baseUrl is required');
    }
    if (!options.apiKey) {
      throw new Error('apiKey is required');
    }
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetch ?? fetch;
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'x-api-key': this.apiKey,
        ...init?.headers,
      },
    });

    if (!response.ok) {
      let body: ApiErrorEnvelope = {};
      try {
        body = (await response.json()) as ApiErrorEnvelope;
      } catch {
        // Non-JSON error response.
      }
      throw new RelayApiError(
        response.status,
        body.error?.code ?? 'request_failed',
        body.error?.message ?? body.message ?? `Request failed with status ${response.status}`,
        body.error?.details,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  }

  private query(params: Record<string, string | number | undefined>): string {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        search.set(key, String(value));
      }
    }
    const value = search.toString();
    return value ? `?${value}` : '';
  }

  getMe(): Promise<ApiEnvelope<TenantSummary>> {
    return this.request('/v1/me');
  }

  listEndpoints(): Promise<ApiEnvelope<EndpointSummary[]>> {
    return this.request('/v1/endpoints');
  }

  getEndpoint(id: string): Promise<ApiEnvelope<EndpointSummary>> {
    return this.request(`/v1/endpoints/${encodeURIComponent(id)}`);
  }

  createEndpoint(input: CreateEndpointInput): Promise<ApiEnvelope<EndpointCreated>> {
    return this.request('/v1/endpoints', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateEndpoint(id: string, input: UpdateEndpointInput): Promise<ApiEnvelope<EndpointSummary>> {
    return this.request(`/v1/endpoints/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    });
  }

  deleteEndpoint(id: string): Promise<void> {
    return this.request(`/v1/endpoints/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  rotateSecret(id: string): Promise<ApiEnvelope<EndpointCreated>> {
    return this.request(`/v1/endpoints/${encodeURIComponent(id)}/rotate-secret`, {
      method: 'POST',
    });
  }

  testEndpoint(id: string): Promise<ApiEnvelope<{ deliveryId: string }>> {
    return this.request(`/v1/endpoints/${encodeURIComponent(id)}/test`, {
      method: 'POST',
    });
  }

  listSubscriptions(endpointId: string): Promise<ApiEnvelope<SubscriptionSummary[]>> {
    return this.request(`/v1/endpoints/${encodeURIComponent(endpointId)}/subscriptions`);
  }

  createSubscription(
    endpointId: string,
    input: SubscriptionInput,
  ): Promise<ApiEnvelope<SubscriptionSummary>> {
    return this.request(`/v1/endpoints/${encodeURIComponent(endpointId)}/subscriptions`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  updateSubscription(
    endpointId: string,
    subscriptionId: string,
    input: UpdateSubscriptionInput,
  ): Promise<ApiEnvelope<SubscriptionSummary>> {
    return this.request(
      `/v1/endpoints/${encodeURIComponent(endpointId)}/subscriptions/${encodeURIComponent(subscriptionId)}`,
      { method: 'PATCH', body: JSON.stringify(input) },
    );
  }

  deleteSubscription(endpointId: string, subscriptionId: string): Promise<void> {
    return this.request(
      `/v1/endpoints/${encodeURIComponent(endpointId)}/subscriptions/${encodeURIComponent(subscriptionId)}`,
      { method: 'DELETE' },
    );
  }

  listEvents(params: ListEventsParams = {}): Promise<ApiEnvelope<Paginated<EventSummary>>> {
    return this.request(
      `/v1/events${this.query({
        limit: params.limit,
        cursor: params.cursor,
        type: params.type,
      })}`,
    );
  }

  listDeliveries(
    params: ListDeliveriesParams = {},
  ): Promise<ApiEnvelope<Paginated<DeliverySummary>>> {
    return this.request(
      `/v1/deliveries${this.query({
        limit: params.limit,
        cursor: params.cursor,
        status: params.status,
        endpointId: params.endpointId,
      })}`,
    );
  }

  getDelivery(id: string): Promise<ApiEnvelope<DeliveryDetail>> {
    return this.request(`/v1/deliveries/${encodeURIComponent(id)}`);
  }

  replayDelivery(id: string): Promise<ApiEnvelope<DeliverySummary>> {
    return this.request(`/v1/deliveries/${encodeURIComponent(id)}/replay`, {
      method: 'POST',
    });
  }

  listDeadLetters(limit = 25): Promise<ApiEnvelope<Paginated<DeliverySummary>>> {
    return this.request(`/v1/dlq${this.query({ limit })}`);
  }

  bulkReplay(input: ReplayDeliveriesInput): Promise<ApiEnvelope<{ replayed: number }>> {
    return this.request('/v1/dlq/replay', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  getStats(): Promise<ApiEnvelope<StatsSummary>> {
    return this.request('/v1/stats');
  }

  listAuditLogs(limit = 25): Promise<ApiEnvelope<AuditLogSummary[]>> {
    return this.request(`/v1/audit-logs${this.query({ limit })}`);
  }
}

export type {
  AuditLogSummary,
  DeliveryDetail,
  DeliverySummary,
  EndpointCreated,
  EndpointSummary,
  EventSummary,
  RelayEvent,
  StatsSummary,
  SubscriptionSummary,
  TenantSummary,
};
