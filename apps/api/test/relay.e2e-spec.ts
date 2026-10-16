import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { verifyWebhook } from '@stellar-relay/sdk';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { DeliveryWorker } from '../src/deliveries/delivery.worker';
import { PrismaService } from '../src/prisma/prisma.service';

interface ReceivedRequest {
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

interface Receiver {
  url: string;
  received: ReceivedRequest[];
  close: () => Promise<void>;
}

const ADMIN_TOKEN = 'test_admin_token_0123456789';

describe('relay (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let worker: DeliveryWorker;
  let receiver: Receiver;
  let apiKey: string;
  let endpointSecret: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    await app.init();
    prisma = app.get(PrismaService);
    worker = app.get(DeliveryWorker);
    receiver = await startReceiver();

    await prisma.deliveryAttempt.deleteMany();
    await prisma.delivery.deleteMany();
    await prisma.event.deleteMany();
    await prisma.auditLog.deleteMany();
    await prisma.subscription.deleteMany();
    await prisma.endpoint.deleteMany();
    await prisma.tenant.deleteMany();
    await prisma.ingestCheckpoint.deleteMany();
  });

  afterAll(async () => {
    await receiver.close();
    await app.close();
  });

  it('requires an admin token to provision tenants', async () => {
    await request(app.getHttpServer()).post('/v1/admin/tenants').send({ name: 'Nope' }).expect(401);
  });

  it('provisions a tenant and returns the API key once', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/admin/tenants')
      .set('x-admin-token', ADMIN_TOKEN)
      .send({ name: 'E2E Tenant' })
      .expect(201);

    apiKey = response.body.data.apiKey as string;
    expect(apiKey).toMatch(/^ser_/);

    const me = await request(app.getHttpServer())
      .get('/v1/me')
      .set('x-api-key', apiKey)
      .expect(200);
    expect(me.body.data.name).toBe('E2E Tenant');
    expect(me.body.data.apiKeyPrefix).toBe(apiKey.slice(0, 12));
  });

  it('rejects requests without a tenant key', async () => {
    await request(app.getHttpServer()).get('/v1/endpoints').expect(401);
  });

  it('validates endpoint payloads', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/endpoints')
      .set('x-api-key', apiKey)
      .send({ name: 'Missing URL' })
      .expect(400);
    expect(response.body.error.code).toBe('validation_error');
  });

  it('creates an endpoint with a payment subscription', async () => {
    const response = await request(app.getHttpServer())
      .post('/v1/endpoints')
      .set('x-api-key', apiKey)
      .send({
        name: 'Payments',
        url: `${receiver.url}/webhook`,
        subscriptions: [{ sourceType: 'payment', network: 'testnet' }],
      })
      .expect(201);

    expect(response.body.data.secret).toMatch(/^whsec_/);
    endpointSecret = response.body.data.secret as string;
    expect(response.body.data.subscriptions).toHaveLength(1);
  });

  it('simulates a payment, delivers it, and verifies the signature', async () => {
    const simulation = await request(app.getHttpServer())
      .post('/v1/admin/events/simulate')
      .set('x-admin-token', ADMIN_TOKEN)
      .send({
        type: 'payment.received',
        network: 'testnet',
        data: {
          from: `G${'A'.repeat(55)}`,
          to: `G${'B'.repeat(55)}`,
          amount: '12.5000000',
          asset: { code: 'XLM', issuer: null },
          operationType: 'payment',
          memo: null,
          memoType: null,
        },
      })
      .expect(201);

    expect(simulation.body.data.deliveryCount).toBe(1);

    const events = await request(app.getHttpServer())
      .get('/v1/events')
      .set('x-api-key', apiKey)
      .expect(200);
    expect(events.body.data.items[0].type).toBe('payment.received');

    const pending = await request(app.getHttpServer())
      .get('/v1/deliveries?status=pending')
      .set('x-api-key', apiKey)
      .expect(200);
    const deliveryId = pending.body.data.items[0].id as string;
    expect(deliveryId).toBeTruthy();

    await worker.tick();
    const received = await waitFor(() => receiver.received.find((item) => item.url === '/webhook'));
    const signature = received.headers['x-relay-signature'];
    expect(typeof signature).toBe('string');

    const verification = verifyWebhook({
      payload: received.body,
      signatureHeader: String(signature),
      secret: endpointSecret,
    });
    expect(verification.valid).toBe(true);
    expect(verification.reason).toBeUndefined();

    const detail = await waitForDelivery(app, apiKey, deliveryId, 'succeeded');
    expect(detail.attempts).toHaveLength(1);
    expect(detail.attempts[0]!.outcome).toBe('succeeded');
    expect(detail.lastResponseStatus).toBe(200);
  });

  it('reports stats and replays a delivery as a new generation', async () => {
    const stats = await request(app.getHttpServer())
      .get('/v1/stats')
      .set('x-api-key', apiKey)
      .expect(200);
    expect(stats.body.data.deliveries24h).toBeGreaterThanOrEqual(1);
    expect(stats.body.data.succeeded24h).toBeGreaterThanOrEqual(1);
    expect(stats.body.data.successRate24h).toBeGreaterThan(0);

    const deliveries = await request(app.getHttpServer())
      .get('/v1/deliveries?status=succeeded')
      .set('x-api-key', apiKey)
      .expect(200);
    const original = deliveries.body.data.items[0].id as string;
    const replay = await request(app.getHttpServer())
      .post(`/v1/deliveries/${original}/replay`)
      .set('x-api-key', apiKey)
      .expect(200);
    expect(replay.body.data.generation).toBe(1);
    expect(replay.body.data.id).not.toBe(original);
  });

  it('moves exhausted deliveries to the dead-letter queue', async () => {
    const endpoint = await request(app.getHttpServer())
      .post('/v1/endpoints')
      .set('x-api-key', apiKey)
      .send({
        name: 'Failing receiver',
        url: `${receiver.url}/fail`,
        subscriptions: [{ sourceType: 'payment' }],
      })
      .expect(201);

    await request(app.getHttpServer())
      .post('/v1/admin/events/simulate')
      .set('x-admin-token', ADMIN_TOKEN)
      .send({
        type: 'payment.received',
        data: {
          from: `G${'C'.repeat(55)}`,
          to: `G${'D'.repeat(55)}`,
          amount: '1.0000000',
          asset: { code: 'XLM', issuer: null },
          operationType: 'payment',
          memo: null,
          memoType: null,
        },
      })
      .expect(201);

    const deliveries = await request(app.getHttpServer())
      .get(`/v1/deliveries?status=pending&endpointId=${endpoint.body.data.id}`)
      .set('x-api-key', apiKey)
      .expect(200);
    const deliveryId = deliveries.body.data.items[0].id as string;

    await prisma.delivery.update({ where: { id: deliveryId }, data: { maxAttempts: 1 } });
    await worker.tick();

    const dead = await waitForDelivery(app, apiKey, deliveryId, 'dead');
    expect(dead.attempts[0]!.outcome).toBe('http_error');
    expect(dead.lastResponseStatus).toBe(500);

    const dlq = await request(app.getHttpServer())
      .get('/v1/deliveries/dead')
      .set('x-api-key', apiKey)
      .expect(200);
    expect(dlq.body.data.items.map((item: { id: string }) => item.id)).toContain(deliveryId);
  });

  it('rotates secrets and sends signed test events', async () => {
    const endpoints = await request(app.getHttpServer())
      .get('/v1/endpoints')
      .set('x-api-key', apiKey)
      .expect(200);
    const endpoint = endpoints.body.data.find((item: { name: string }) => item.name === 'Payments');
    expect(endpoint).toBeTruthy();

    const rotated = await request(app.getHttpServer())
      .post(`/v1/endpoints/${endpoint.id}/rotate-secret`)
      .set('x-api-key', apiKey)
      .expect(201);
    expect(rotated.body.data.secret).toMatch(/^whsec_/);

    const testSend = await request(app.getHttpServer())
      .post(`/v1/endpoints/${endpoint.id}/test`)
      .set('x-api-key', apiKey)
      .expect(200);
    expect(testSend.body.data.ok).toBe(true);
  });

  it('records audit entries', async () => {
    const audit = await request(app.getHttpServer())
      .get('/v1/audit-logs')
      .set('x-api-key', apiKey)
      .expect(200);
    const actions = audit.body.data.items.map((item: { action: string }) => item.action);
    expect(actions).toEqual(
      expect.arrayContaining(['endpoint.created', 'delivery.replayed', 'endpoint.test_sent']),
    );
  });
});

async function waitForDelivery(
  app: INestApplication,
  apiKey: string,
  id: string,
  status: string,
): Promise<{ attempts: { outcome: string }[]; lastResponseStatus: number | null }> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await request(app.getHttpServer())
      .get(`/v1/deliveries/${id}`)
      .set('x-api-key', apiKey)
      .expect(200);
    if (response.body.data.status === status) {
      return response.body.data;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Delivery ${id} did not reach status ${status}`);
}

async function waitFor<T>(predicate: () => T | undefined, timeoutMs = 5_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const value = predicate();
    if (value !== undefined) {
      return value;
    }
    if (Date.now() > deadline) {
      throw new Error('Timed out waiting for condition');
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function startReceiver(): Promise<Receiver> {
  const received: ReceivedRequest[] = [];
  const server: Server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => {
      body += chunk.toString('utf8');
    });
    req.on('end', () => {
      received.push({ url: req.url ?? '/', headers: req.headers, body });
      res.statusCode = req.url === '/fail' ? 500 : 200;
      res.end('ok');
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Failed to bind test receiver');
  }
  return {
    url: `http://127.0.0.1:${address.port}`,
    received,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}
