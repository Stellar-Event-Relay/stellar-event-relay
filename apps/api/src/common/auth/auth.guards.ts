import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { CryptoService, timingSafeStringEqual } from '../crypto/crypto.service';
import { ApiError } from '../http/api-error';
import { PrismaService } from '../../prisma/prisma.service';
import type { TenantRequest } from './tenant-context';

@Injectable()
export class AdminGuard implements CanActivate {
  private readonly adminToken: string;

  constructor(config: ConfigService) {
    this.adminToken = config.getOrThrow<string>('ADMIN_TOKEN');
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const provided = request.headers['x-admin-token'];
    const token = Array.isArray(provided) ? provided[0] : provided;
    if (!token || !timingSafeStringEqual(token, this.adminToken)) {
      throw ApiError.unauthorized('Missing or invalid admin token');
    }
    return true;
  }
}

@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    const provided = request.headers['x-api-key'];
    const apiKey = Array.isArray(provided) ? provided[0] : provided;
    if (!apiKey) {
      throw ApiError.unauthorized('Missing x-api-key header');
    }

    const tenant = await this.prisma.tenant.findUnique({
      where: { apiKeyHash: this.crypto.hashApiKey(apiKey) },
    });
    if (!tenant) {
      throw ApiError.unauthorized('Invalid API key');
    }

    request.tenant = {
      id: tenant.id,
      name: tenant.name,
      apiKeyPrefix: tenant.apiKeyPrefix,
      createdAt: tenant.createdAt.toISOString(),
    };
    return true;
  }
}
