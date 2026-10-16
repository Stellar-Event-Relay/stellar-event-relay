import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('health (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports liveness without touching the database', async () => {
    await request(app.getHttpServer()).get('/v1/healthz/live').expect(200).expect({ status: 'ok' });
  });

  it('reports readiness against Postgres', async () => {
    const response = await request(app.getHttpServer()).get('/v1/healthz').expect(200);
    expect(response.body).toMatchObject({ status: 'ok', database: 'ok' });
  });
});
