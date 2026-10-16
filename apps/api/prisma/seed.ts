import { createCipheriv, createHmac, randomBytes } from 'node:crypto';
import { loadEnvFile } from 'node:process';
import { PrismaClient } from '@prisma/client';

try {
  loadEnvFile('../../.env');
} catch {
  // Ignore when the caller already provided the environment.
}

const prisma = new PrismaClient();

const DEMO_API_KEY = process.env.SEED_API_KEY ?? 'ser_demo_local_development_key_0001';
const DEMO_WEBHOOK_SECRET =
  process.env.SEED_WEBHOOK_SECRET ?? 'whsec_demo_local_development_secret_0001';
const DEMO_ENDPOINT_URL = process.env.SEED_ENDPOINT_URL ?? 'http://127.0.0.1:4000/webhook';
const DEMO_CONTRACT_ID = process.env.DEMO_CONTRACT_ID;

async function main(): Promise<void> {
  const pepper = required('API_KEY_PEPPER');
  const encryptionKey = Buffer.from(required('ENCRYPTION_KEY'), 'base64');
  if (encryptionKey.length !== 32) {
    throw new Error('ENCRYPTION_KEY must decode to exactly 32 bytes');
  }

  const apiKeyHash = createHmac('sha256', pepper).update(DEMO_API_KEY).digest('hex');
  const tenant = await prisma.tenant.upsert({
    where: { apiKeyHash },
    create: {
      name: 'Local Demo',
      apiKeyHash,
      apiKeyPrefix: DEMO_API_KEY.slice(0, 12),
    },
    update: { name: 'Local Demo' },
  });

  const secretCiphertext = encryptSecret(DEMO_WEBHOOK_SECRET, encryptionKey);
  const existing = await prisma.endpoint.findFirst({
    where: { tenantId: tenant.id, name: 'Local demo receiver' },
  });
  const endpoint = existing
    ? await prisma.endpoint.update({
        where: { id: existing.id },
        data: {
          url: DEMO_ENDPOINT_URL,
          status: 'active',
          secretCiphertext,
          secretPrefix: DEMO_WEBHOOK_SECRET.slice(0, 12),
        },
      })
    : await prisma.endpoint.create({
        data: {
          tenantId: tenant.id,
          name: 'Local demo receiver',
          url: DEMO_ENDPOINT_URL,
          description: 'Created by prisma/seed.ts',
          status: 'active',
          secretCiphertext,
          secretPrefix: DEMO_WEBHOOK_SECRET.slice(0, 12),
        },
      });

  const paymentSubscription = await prisma.subscription.findFirst({
    where: { endpointId: endpoint.id, sourceType: 'payment', account: null },
  });
  if (!paymentSubscription) {
    await prisma.subscription.create({
      data: {
        endpointId: endpoint.id,
        sourceType: 'payment',
        network: 'testnet',
        enabled: true,
      },
    });
  }

  if (DEMO_CONTRACT_ID) {
    const contractSubscription = await prisma.subscription.findFirst({
      where: { endpointId: endpoint.id, contractId: DEMO_CONTRACT_ID },
    });
    if (!contractSubscription) {
      await prisma.subscription.create({
        data: {
          endpointId: endpoint.id,
          sourceType: 'contract_event',
          network: 'testnet',
          contractId: DEMO_CONTRACT_ID,
          enabled: true,
        },
      });
    }
  }

  console.warn('Seed complete');
  console.warn(`Tenant:      ${tenant.name} (${tenant.id})`);
  console.warn(`API key:     ${DEMO_API_KEY}`);
  console.warn(`Endpoint:    ${endpoint.url} (${endpoint.id})`);
  console.warn(`Secret:      ${DEMO_WEBHOOK_SECRET}`);
  if (!DEMO_CONTRACT_ID) {
    console.warn('Set DEMO_CONTRACT_ID to also seed a contract event subscription.');
  }
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is required to seed the database`);
  }
  return value;
}

function encryptSecret(secret: string, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from('stellar-event-relay:webhook-secret:v1', 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return [
    'v1',
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
