import type {
  AuditLogSummary,
  DeliveryDetail,
  DeliverySummary,
  EndpointCreated,
  EndpointSummary,
  EventSummary,
  Paginated,
  StatsSummary,
  SubscriptionSummary,
  TenantSummary,
} from '@stellar-relay/shared';

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:3001/v1').replace(
  /\/$/,
  '',
);

interface ApiEnvelope<T> {
  data: T;
}

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
}

export class RelayApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'RelayApiError';
  }
}

interface RequestOptions {
  apiKey: string;
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        'x-api-key': options.apiKey,
        ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
      cache: 'no-store',
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new RelayApiError(
      0,
      'network_error',
      `Could not reach the relay API at ${API_BASE_URL}. Is it running?`,
    );
  }

  const text = await response.text();
  const payload = (text ? JSON.parse(text) : {}) as ApiEnvelope<T> & ApiErrorBody;

  if (!response.ok) {
    const body = payload.error ?? {};
    throw new RelayApiError(
      response.status,
      body.code ?? 'request_failed',
      body.message ?? `Request failed with status ${response.status}`,
      body.details,
    );
  }

  return (payload as ApiEnvelope<T>).data;
}

export interface TestSendResult {
  eventId: string;
  ok: boolean;
  outcome: string;
  status: number | null;
  error: string | null;
  durationMs: number;
}

export interface EndpointInput {
  name: string;
  url: string;
  description?: string;
  subscriptions?: SubscriptionInput[];
}

export interface SubscriptionInput {
  sourceType: 'payment' | 'contract_event';
  network?: 'testnet' | 'mainnet' | 'futurenet';
  account?: string | null;
  assetCode?: string | null;
  assetIssuer?: string | null;
  contractId?: string | null;
  eventName?: string | null;
  enabled?: boolean;
}

export const relayApi = {
  me: (apiKey: string) => request<TenantSummary>('/me', { apiKey }),
  stats: (apiKey: string) => request<StatsSummary>('/stats', { apiKey }),

  listEndpoints: (apiKey: string) => request<EndpointSummary[]>('/endpoints', { apiKey }),
  createEndpoint: (apiKey: string, input: EndpointInput) =>
    request<EndpointCreated>('/endpoints', { apiKey, method: 'POST', body: input }),
  updateEndpoint: (
    apiKey: string,
    id: string,
    input: { name?: string; url?: string; description?: string | null; status?: string },
  ) => request<EndpointSummary>(`/endpoints/${id}`, { apiKey, method: 'PATCH', body: input }),
  deleteEndpoint: (apiKey: string, id: string) =>
    request<{ id: string; deleted: boolean }>(`/endpoints/${id}`, { apiKey, method: 'DELETE' }),
  rotateSecret: (apiKey: string, id: string) =>
    request<{ id: string; secret: string }>(`/endpoints/${id}/rotate-secret`, {
      apiKey,
      method: 'POST',
    }),
  testEndpoint: (apiKey: string, id: string) =>
    request<TestSendResult>(`/endpoints/${id}/test`, { apiKey, method: 'POST' }),

  listSubscriptions: (apiKey: string, endpointId: string) =>
    request<SubscriptionSummary[]>(`/endpoints/${endpointId}/subscriptions`, { apiKey }),
  createSubscription: (apiKey: string, endpointId: string, input: SubscriptionInput) =>
    request<SubscriptionSummary>(`/endpoints/${endpointId}/subscriptions`, {
      apiKey,
      method: 'POST',
      body: input,
    }),
  updateSubscription: (
    apiKey: string,
    endpointId: string,
    subscriptionId: string,
    input: Partial<SubscriptionInput>,
  ) =>
    request<SubscriptionSummary>(`/endpoints/${endpointId}/subscriptions/${subscriptionId}`, {
      apiKey,
      method: 'PATCH',
      body: input,
    }),
  deleteSubscription: (apiKey: string, endpointId: string, subscriptionId: string) =>
    request<{ id: string; deleted: boolean }>(
      `/endpoints/${endpointId}/subscriptions/${subscriptionId}`,
      { apiKey, method: 'DELETE' },
    ),

  listEvents: (apiKey: string, params: { cursor?: string; type?: string; limit?: number }) => {
    const search = new URLSearchParams();
    if (params.cursor) search.set('cursor', params.cursor);
    if (params.type) search.set('type', params.type);
    search.set('limit', String(params.limit ?? 25));
    return request<Paginated<EventSummary>>(`/events?${search.toString()}`, { apiKey });
  },

  listDeliveries: (
    apiKey: string,
    params: { cursor?: string; status?: string; endpointId?: string; limit?: number },
    dead = false,
  ) => {
    const search = new URLSearchParams();
    if (params.cursor) search.set('cursor', params.cursor);
    if (params.status) search.set('status', params.status);
    if (params.endpointId) search.set('endpointId', params.endpointId);
    search.set('limit', String(params.limit ?? 25));
    return request<Paginated<DeliverySummary>>(
      `/deliveries${dead ? '/dead' : ''}?${search.toString()}`,
      { apiKey },
    );
  },
  getDelivery: (apiKey: string, id: string) =>
    request<DeliveryDetail>(`/deliveries/${id}`, { apiKey }),
  replayDelivery: (apiKey: string, id: string) =>
    request<DeliverySummary>(`/deliveries/${id}/replay`, { apiKey, method: 'POST' }),

  listAuditLogs: (apiKey: string, params: { cursor?: string; action?: string; limit?: number }) => {
    const search = new URLSearchParams();
    if (params.cursor) search.set('cursor', params.cursor);
    if (params.action) search.set('action', params.action);
    search.set('limit', String(params.limit ?? 25));
    return request<Paginated<AuditLogSummary>>(`/audit-logs?${search.toString()}`, { apiKey });
  },
};
