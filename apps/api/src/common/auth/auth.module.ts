import { createParamDecorator, ExecutionContext, Global, Module } from '@nestjs/common';
import { ApiError } from '../http/api-error';
import { AdminGuard, TenantGuard } from './auth.guards';
import type { TenantContext, TenantRequest } from './tenant-context';

export const CurrentTenant = createParamDecorator(
  (_data: unknown, context: ExecutionContext): TenantContext => {
    const request = context.switchToHttp().getRequest<TenantRequest>();
    if (!request.tenant) {
      throw ApiError.unauthorized('This route requires a tenant API key');
    }
    return request.tenant;
  },
);

@Global()
@Module({
  providers: [AdminGuard, TenantGuard],
  exports: [AdminGuard, TenantGuard],
})
export class AuthModule {}
