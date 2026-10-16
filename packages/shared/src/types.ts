import type {
  AttemptOutcome,
  DeliveryStatus,
  EndpointStatus,
  Network,
  RelayEventType,
  SourceType,
} from './constants';
import type { ContractEventData, PaymentData } from './schemas';

export interface Paginated<T> {
  items: T[];
  nextCursor: string | null;
}

export interface TenantSummary {
  id: string;
  name: string;
  apiKeyPrefix: string;
  createdAt: string;
}

export interface SubscriptionSummary {
  id: string;
  endpointId: string;
  sourceType: SourceType;
  network: Network;
  account: string | null;
  assetCode: string | null;
  assetIssuer: string | null;
  contractId: string | null;
  eventName: string | null;
  enabled: boolean;
  createdAt: string;
}

export interface EndpointSummary {
  id: string;
  name: string;
  url: string;
  description: string | null;
  status: EndpointStatus;
  secretPrefix: string;
  createdAt: string;
  updatedAt: string;
  subscriptions?: SubscriptionSummary[];
}

export interface EndpointCreated extends EndpointSummary {
  secret: string;
}

export interface EventSummary {
  id: string;
  type: RelayEventType;
  network: Network;
  sourceType: SourceType;
  ledger: number;
  txHash: string;
  contractId: string | null;
  occurredAt: string;
  createdAt: string;
  data: PaymentData | ContractEventData;
}

export interface DeliverySummary {
  id: string;
  eventId: string;
  endpointId: string;
  status: DeliveryStatus;
  attemptCount: number;
  maxAttempts: number;
  generation: number;
  nextAttemptAt: string;
  lastError: string | null;
  lastResponseStatus: number | null;
  lastDurationMs: number | null;
  createdAt: string;
  updatedAt: string;
  event?: EventSummary;
  endpoint?: Pick<EndpointSummary, 'id' | 'name' | 'url'>;
}

export interface DeliveryAttemptSummary {
  id: string;
  attemptNumber: number;
  outcome: AttemptOutcome;
  responseStatus: number | null;
  responseBody: string | null;
  errorMessage: string | null;
  durationMs: number;
  createdAt: string;
}

export interface DeliveryDetail extends DeliverySummary {
  attempts: DeliveryAttemptSummary[];
}

export interface StatsSummary {
  endpoints: number;
  activeEndpoints: number;
  subscriptions: number;
  events24h: number;
  deliveries24h: number;
  succeeded24h: number;
  deadLetters: number;
  pendingDeliveries: number;
  successRate24h: number;
}

export interface AuditLogSummary {
  id: string;
  actor: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: unknown;
  createdAt: string;
}
