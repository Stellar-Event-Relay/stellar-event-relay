import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const port = config.get<number>('PORT', 3001);
  const webOrigin = config.get<string>('WEB_ORIGIN', 'http://localhost:3000');
  const nodeEnv = config.get<string>('NODE_ENV', 'development');

  app.setGlobalPrefix('v1');
  app.enableCors({
    origin: webOrigin,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['content-type', 'x-api-key', 'x-admin-token'],
  });
  app.use(
    helmet({
      contentSecurityPolicy: nodeEnv === 'production' ? undefined : false,
      crossOriginResourcePolicy: false,
    }),
  );
  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Stellar Event Relay API')
    .setDescription(
      'Multi-tenant webhook delivery for Stellar payments and Soroban contract events.',
    )
    .setVersion('0.1.0')
    .addApiKey({ type: 'apiKey', name: 'x-api-key', in: 'header' }, 'tenant-api-key')
    .addApiKey({ type: 'apiKey', name: 'x-admin-token', in: 'header' }, 'admin-token')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  await app.listen(port, '0.0.0.0');
  Logger.log(`API listening on http://localhost:${port}/v1/healthz`, 'Bootstrap');
  Logger.log(`OpenAPI docs at http://localhost:${port}/docs`, 'Bootstrap');
}

void bootstrap();
