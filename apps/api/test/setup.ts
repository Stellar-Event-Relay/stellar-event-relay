process.env.NODE_ENV = 'test';
process.env.PORT ??= '3001';
process.env.WEB_ORIGIN ??= 'http://localhost:3000';
process.env.DATABASE_URL ??=
  process.env.TEST_DATABASE_URL ?? 'postgresql://relay:relay@127.0.0.1:15432/relay_test';
process.env.ADMIN_TOKEN ??= 'test_admin_token_0123456789';
process.env.API_KEY_PEPPER ??= 'test_pepper_0123456789_0123456789_0123456789';
process.env.ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString('base64');
process.env.ALLOW_PRIVATE_WEBHOOKS ??= 'true';
process.env.ALLOW_HTTP_WEBHOOKS ??= 'true';
process.env.INGEST_HORIZON_ENABLED ??= 'false';
process.env.INGEST_SOROBAN_ENABLED ??= 'false';
process.env.DELIVERY_WORKER_ENABLED ??= 'false';
