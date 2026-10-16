import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { CurrentTenant } from '../common/auth/auth.module';
import { TenantGuard } from '../common/auth/auth.guards';
import type { TenantContext } from '../common/auth/tenant-context';

@ApiTags('me')
@ApiSecurity('tenant-api-key')
@UseGuards(TenantGuard)
@Controller('me')
export class MeController {
  @Get()
  @ApiOperation({ summary: 'Return the authenticated tenant' })
  me(@CurrentTenant() tenant: TenantContext): { data: TenantContext } {
    return { data: tenant };
  }
}
