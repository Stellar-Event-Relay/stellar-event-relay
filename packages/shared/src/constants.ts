export const NETWORKS = ['testnet', 'mainnet'] as const;
export type Network = (typeof NETWORKS)[number];

export const SOURCE_TYPES = ['payment', 'contract_event'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const ENDPOINT_STATUSES = ['active', 'paused'] as const;
export type EndpointStatus = (typeof ENDPOINT_STATUSES)[number];

export const DELIVERY_STATUSES = [
  'pending',
  'delivering',
  'retrying',
  'succeeded',
  'dead',
] as const;
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const ATTEMPT_OUTCOMES = ['succeeded', 'http_error', 'timeout', 'network_error'] as const;
export type AttemptOutcome = (typeof ATTEMPT_OUTCOMES)[number];

export const RELAY_EVENT_TYPES = ['payment.received', 'contract.event'] as const;
export type RelayEventType = (typeof RELAY_EVENT_TYPES)[number];

export const EVENT_SCHEMA_VERSION = 1;

export const SIGNATURE_HEADER = 'x-relay-signature';
export const DELIVERY_ID_HEADER = 'x-relay-id';
export const EVENT_ID_HEADER = 'x-relay-event-id';
export const ATTEMPT_HEADER = 'x-relay-attempt';
export const TIMESTAMP_HEADER = 'x-relay-timestamp';

export const DEFAULT_SIGNATURE_TOLERANCE_SECONDS = 300;

export const API_KEY_PREFIX = 'ser_';
export const WEBHOOK_SECRET_PREFIX = 'whsec_';

export const STELLAR_ACCOUNT_REGEX = /^G[A-Z2-7]{55}$/;
export const STELLAR_CONTRACT_REGEX = /^C[A-Z2-7]{55}$/;
export const STELLAR_TX_HASH_REGEX = /^[0-9a-f]{64}$/;
