import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { listEventsQuerySchema, type ListEventsQuery } from '@stellar-relay/shared';
import { CurrentTenant } from '../common/auth/auth.module';
import { TenantGuard } from '../common/auth/auth.guards';
import type { TenantContext } from '../common/auth/tenant-context';
import { ZodValidationPipe } from '../common/http/zod-validation.pipe';
import { EventsService } from './events.service';

@ApiTags('events')
@ApiSecurity('tenant-api-key')
@UseGuards(TenantGuard)
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  @ApiOperation({ summary: 'List events that were dispatched to this tenant' })
  async list(
    @CurrentTenant() tenant: TenantContext,
    @Query(new ZodValidationPipe(listEventsQuerySchema)) query: ListEventsQuery,
  ) {
    return { data: await this.events.list(tenant.id, query) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single event' })
  async get(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.events.get(tenant.id, id) };
  }
}
