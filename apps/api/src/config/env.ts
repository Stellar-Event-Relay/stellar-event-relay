import { z } from 'zod';

const booleanString = (defaultValue: 'true' | 'false') =>
  z
    .string()
    .default(defaultValue)
    .transform((value) => value.toLowerCase() === 'true');

const base64Key = z.string().refine(
  (value) => {
    try {
      return Buffer.from(value, 'base64').length === 32;
    } catch {
      return false;
    }
  },
  { message: 'must be 32 bytes encoded as base64' },
);

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  WEB_ORIGIN: z.string().min(1).default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1),
  ADMIN_TOKEN: z.string().min(16),
  API_KEY_PEPPER: z.string().min(32),
  ENCRYPTION_KEY: base64Key,
  STELLAR_NETWORK: z.enum(['testnet', 'mainnet']).default('testnet'),
  HORIZON_URL: z.url().default('https://horizon-testnet.stellar.org'),
  SOROBAN_RPC_URL: z.url().default('https://soroban-testnet.stellar.org'),
  INGEST_HORIZON_ENABLED: booleanString('true'),
  INGEST_SOROBAN_ENABLED: booleanString('true'),
  INGEST_POLL_INTERVAL_MS: z.coerce.number().int().min(1_000).max(300_000).default(15_000),
  HORIZON_START_CURSOR: z.string().optional(),
  DELIVERY_POLL_INTERVAL_MS: z.coerce.number().int().min(250).max(60_000).default(2_000),
  DELIVERY_WORKER_ENABLED: booleanString('true'),
  WEBHOOK_TIMEOUT_MS: z.coerce.number().int().min(1_000).max(60_000).default(10_000),
  DELIVERY_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(5),
  DELIVERY_RETRY_DELAYS_MS: z
    .string()
    .default('30000,120000,600000,3600000,21600000')
    .transform((value) => value.split(',').map((item) => Number(item.trim())))
    .refine(
      (values) =>
        values.length > 0 && values.every((value) => Number.isInteger(value) && value >= 0),
      { message: 'must be a comma-separated list of non-negative integers' },
    ),
  ALLOW_PRIVATE_WEBHOOKS: booleanString('false'),
  ALLOW_HTTP_WEBHOOKS: booleanString('false'),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return parsed.data;
}
