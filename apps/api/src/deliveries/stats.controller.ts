import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { CurrentTenant } from '../common/auth/auth.module';
import { TenantGuard } from '../common/auth/auth.guards';
import type { TenantContext } from '../common/auth/tenant-context';
import { DeliveriesService } from './deliveries.service';

@ApiTags('stats')
@ApiSecurity('tenant-api-key')
@UseGuards(TenantGuard)
@Controller('stats')
export class StatsController {
  constructor(private readonly deliveries: DeliveriesService) {}

  @Get()
  @ApiOperation({ summary: 'Dashboard totals and rolling 24 hour delivery health' })
  async stats(@CurrentTenant() tenant: TenantContext) {
    return { data: await this.deliveries.stats(tenant.id) };
  }
}
