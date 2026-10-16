import { z } from 'zod';
import {
  ATTEMPT_OUTCOMES,
  DELIVERY_STATUSES,
  ENDPOINT_STATUSES,
  EVENT_SCHEMA_VERSION,
  NETWORKS,
  RELAY_EVENT_TYPES,
  SOURCE_TYPES,
  STELLAR_ACCOUNT_REGEX,
  STELLAR_CONTRACT_REGEX,
  STELLAR_TX_HASH_REGEX,
} from './constants';

const trimmed = (min: number, max: number) => z.string().trim().min(min).max(max);

export const networkSchema = z.enum(NETWORKS);
export const sourceTypeSchema = z.enum(SOURCE_TYPES);
export const endpointStatusSchema = z.enum(ENDPOINT_STATUSES);
export const deliveryStatusSchema = z.enum(DELIVERY_STATUSES);
export const attemptOutcomeSchema = z.enum(ATTEMPT_OUTCOMES);
export const relayEventTypeSchema = z.enum(RELAY_EVENT_TYPES);

export const stellarAccountSchema = z
  .string()
  .trim()
  .regex(STELLAR_ACCOUNT_REGEX, 'Expected a Stellar account address (G...)');

export const stellarContractSchema = z
  .string()
  .trim()
  .regex(STELLAR_CONTRACT_REGEX, 'Expected a Stellar contract address (C...)');

export const stellarTxHashSchema = z
  .string()
  .trim()
  .regex(STELLAR_TX_HASH_REGEX, 'Expected a 64-character transaction hash');

export const webhookUrlSchema = z
  .url({ protocol: /^https?$/ })
  .max(2048, 'Webhook URLs must be 2048 characters or fewer');

export const createEndpointSchema = z.object({
  name: trimmed(1, 80),
  url: webhookUrlSchema,
  description: trimmed(1, 240).optional(),
  subscriptions: z
    .array(z.lazy(() => subscriptionInputSchema))
    .max(20)
    .optional(),
});

export const updateEndpointSchema = z
  .object({
    name: trimmed(1, 80).optional(),
    url: webhookUrlSchema.optional(),
    description: z.string().trim().max(240).nullable().optional(),
    status: endpointStatusSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required',
  });

const subscriptionFields = {
  sourceType: sourceTypeSchema,
  network: networkSchema.optional(),
  account: stellarAccountSchema.nullish(),
  assetCode: trimmed(1, 12).nullish(),
  assetIssuer: stellarAccountSchema.nullish(),
  contractId: stellarContractSchema.nullish(),
  eventName: trimmed(1, 32).nullish(),
  enabled: z.boolean().optional(),
};

function validateSubscription(
  value: {
    sourceType: 'payment' | 'contract_event';
    account?: string | null;
    assetCode?: string | null;
    assetIssuer?: string | null;
    contractId?: string | null;
    eventName?: string | null;
  },
  ctx: z.RefinementCtx,
): void {
  if (value.sourceType === 'payment') {
    if (value.contractId) {
      ctx.addIssue({
        code: 'custom',
        path: ['contractId'],
        message: 'Payment subscriptions cannot filter by contractId',
      });
    }
    if (value.eventName) {
      ctx.addIssue({
        code: 'custom',
        path: ['eventName'],
        message: 'Payment subscriptions cannot filter by eventName',
      });
    }
    if (value.assetIssuer && !value.assetCode) {
      ctx.addIssue({
        code: 'custom',
        path: ['assetCode'],
        message: 'assetCode is required when assetIssuer is set',
      });
    }
    return;
  }

  if (!value.contractId) {
    ctx.addIssue({
      code: 'custom',
      path: ['contractId'],
      message: 'Contract event subscriptions require a contractId',
    });
  }
  if (value.account) {
    ctx.addIssue({
      code: 'custom',
      path: ['account'],
      message: 'Contract event subscriptions cannot filter by account',
    });
  }
  if (value.assetCode || value.assetIssuer) {
    ctx.addIssue({
      code: 'custom',
      path: ['assetCode'],
      message: 'Contract event subscriptions cannot filter by asset',
    });
  }
}

export const subscriptionInputSchema = z
  .object(subscriptionFields)
  .superRefine((value, ctx) => validateSubscription(value, ctx));

export const updateSubscriptionSchema = z
  .object({
    sourceType: sourceTypeSchema.optional(),
    network: networkSchema.optional(),
    account: stellarAccountSchema.nullish(),
    assetCode: trimmed(1, 12).nullish(),
    assetIssuer: stellarAccountSchema.nullish(),
    contractId: stellarContractSchema.nullish(),
    eventName: trimmed(1, 32).nullish(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'At least one field is required',
  });

export const replayDeliveriesSchema = z.object({
  deliveryIds: z.array(z.string().trim().min(1)).min(1).max(100),
});

export const assetSchema = z.object({
  code: z.string().min(1),
  issuer: z.string().nullable(),
});

export const paymentDataSchema = z.object({
  from: z.string(),
  to: z.string(),
  amount: z.string(),
  asset: assetSchema,
  operationType: z.string(),
  memo: z.string().nullable(),
  memoType: z.string().nullable(),
  sourceAmount: z.string().optional(),
  sourceAsset: assetSchema.optional(),
});

export const contractEventDataSchema = z.object({
  contractId: z.string(),
  eventName: z.string().nullable(),
  topics: z.array(z.unknown()),
  value: z.unknown(),
  inSuccessfulContractCall: z.boolean(),
  rawTopics: z.array(z.string()).optional(),
  rawValue: z.string().optional(),
});

export const provenanceSchema = z.object({
  network: networkSchema,
  ledger: z.number().int().nonnegative(),
  txHash: z.string(),
  pagingToken: z.string().nullable(),
  explorerUrl: z.string(),
  horizonUrl: z.string().optional(),
});

export const relayEventSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string().min(1),
    type: z.literal('payment.received'),
    schemaVersion: z.literal(EVENT_SCHEMA_VERSION),
    createdAt: z.string(),
    data: paymentDataSchema,
    provenance: provenanceSchema,
  }),
  z.object({
    id: z.string().min(1),
    type: z.literal('contract.event'),
    schemaVersion: z.literal(EVENT_SCHEMA_VERSION),
    createdAt: z.string(),
    data: contractEventDataSchema,
    provenance: provenanceSchema,
  }),
]);

export const listEventsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().optional(),
  type: relayEventTypeSchema.optional(),
});

export const listDeliveriesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().optional(),
  status: deliveryStatusSchema.optional(),
  endpointId: z.string().optional(),
});

export type CreateEndpointInput = z.infer<typeof createEndpointSchema>;
export type UpdateEndpointInput = z.infer<typeof updateEndpointSchema>;
export type SubscriptionInput = z.infer<typeof subscriptionInputSchema>;
export type UpdateSubscriptionInput = z.infer<typeof updateSubscriptionSchema>;
export type ReplayDeliveriesInput = z.infer<typeof replayDeliveriesSchema>;
export type RelayEvent = z.infer<typeof relayEventSchema>;
export type PaymentData = z.infer<typeof paymentDataSchema>;
export type ContractEventData = z.infer<typeof contractEventDataSchema>;
export type Provenance = z.infer<typeof provenanceSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;
export type ListDeliveriesQuery = z.infer<typeof listDeliveriesQuerySchema>;
