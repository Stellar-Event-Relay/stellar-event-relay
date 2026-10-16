import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  listDeliveriesQuerySchema,
  replayDeliveriesSchema,
  type ListDeliveriesQuery,
  type ReplayDeliveriesInput,
} from '@stellar-relay/shared';
import { CurrentTenant } from '../common/auth/auth.module';
import { TenantGuard } from '../common/auth/auth.guards';
import type { TenantContext } from '../common/auth/tenant-context';
import { ZodValidationPipe } from '../common/http/zod-validation.pipe';
import { DeliveriesService } from './deliveries.service';

@ApiTags('deliveries')
@ApiSecurity('tenant-api-key')
@UseGuards(TenantGuard)
@Controller('deliveries')
export class DeliveriesController {
  constructor(private readonly deliveries: DeliveriesService) {}

  @Get()
  @ApiOperation({ summary: 'List deliveries with cursor pagination' })
  async list(
    @CurrentTenant() tenant: TenantContext,
    @Query(new ZodValidationPipe(listDeliveriesQuerySchema)) query: ListDeliveriesQuery,
  ) {
    return { data: await this.deliveries.list(tenant.id, query) };
  }

  @Get('dead')
  @ApiOperation({ summary: 'List dead-letter deliveries' })
  async dead(
    @CurrentTenant() tenant: TenantContext,
    @Query(new ZodValidationPipe(listDeliveriesQuerySchema)) query: ListDeliveriesQuery,
  ) {
    return { data: await this.deliveries.deadLetters(tenant.id, query) };
  }

  @Post('replay')
  @HttpCode(200)
  @ApiOperation({ summary: 'Replay up to 100 deliveries' })
  async replayMany(
    @CurrentTenant() tenant: TenantContext,
    @Body(new ZodValidationPipe(replayDeliveriesSchema)) body: ReplayDeliveriesInput,
  ) {
    return { data: await this.deliveries.replayMany(tenant.id, body) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a delivery with its attempt history' })
  async get(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.deliveries.get(tenant.id, id) };
  }

  @Post(':id/replay')
  @HttpCode(200)
  @ApiOperation({ summary: 'Replay a delivery as a new generation' })
  async replay(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.deliveries.replay(tenant.id, id) };
  }
}
