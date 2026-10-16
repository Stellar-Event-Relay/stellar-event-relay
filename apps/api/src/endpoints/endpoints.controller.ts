import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import {
  createEndpointSchema,
  subscriptionInputSchema,
  updateEndpointSchema,
  updateSubscriptionSchema,
  type CreateEndpointInput,
  type SubscriptionInput,
  type UpdateEndpointInput,
  type UpdateSubscriptionInput,
} from '@stellar-relay/shared';
import { TenantGuard } from '../common/auth/auth.guards';
import { CurrentTenant } from '../common/auth/auth.module';
import type { TenantContext } from '../common/auth/tenant-context';
import { ZodValidationPipe } from '../common/http/zod-validation.pipe';
import { EndpointsService } from './endpoints.service';

@ApiTags('endpoints')
@ApiSecurity('tenant-api-key')
@UseGuards(TenantGuard)
@Controller('endpoints')
export class EndpointsController {
  constructor(private readonly endpoints: EndpointsService) {}

  @Get()
  @ApiOperation({ summary: 'List webhook endpoints for the authenticated tenant' })
  async list(@CurrentTenant() tenant: TenantContext) {
    return { data: await this.endpoints.list(tenant.id) };
  }

  @Post()
  @ApiOperation({ summary: 'Create an endpoint and receive its signing secret once' })
  async create(
    @CurrentTenant() tenant: TenantContext,
    @Body(new ZodValidationPipe(createEndpointSchema)) body: CreateEndpointInput,
  ) {
    return { data: await this.endpoints.create(tenant.id, body) };
  }

  @Get(':id/subscriptions')
  @ApiOperation({ summary: 'List subscriptions for an endpoint' })
  async listSubscriptions(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.endpoints.listSubscriptions(tenant.id, id) };
  }

  @Post(':id/subscriptions')
  @ApiOperation({ summary: 'Add a subscription to an endpoint' })
  async createSubscription(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(subscriptionInputSchema)) body: SubscriptionInput,
  ) {
    return { data: await this.endpoints.createSubscription(tenant.id, id, body) };
  }

  @Patch(':id/subscriptions/:subscriptionId')
  @ApiOperation({ summary: 'Update a subscription' })
  async updateSubscription(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Param('subscriptionId') subscriptionId: string,
    @Body(new ZodValidationPipe(updateSubscriptionSchema)) body: UpdateSubscriptionInput,
  ) {
    return {
      data: await this.endpoints.updateSubscription(tenant.id, id, subscriptionId, body),
    };
  }

  @Delete(':id/subscriptions/:subscriptionId')
  @ApiOperation({ summary: 'Delete a subscription' })
  async removeSubscription(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Param('subscriptionId') subscriptionId: string,
  ) {
    return { data: await this.endpoints.removeSubscription(tenant.id, id, subscriptionId) };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one endpoint' })
  async get(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.endpoints.get(tenant.id, id) };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an endpoint' })
  async update(
    @CurrentTenant() tenant: TenantContext,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateEndpointSchema)) body: UpdateEndpointInput,
  ) {
    return { data: await this.endpoints.update(tenant.id, id, body) };
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an endpoint and its delivery history' })
  async remove(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.endpoints.remove(tenant.id, id) };
  }

  @Post(':id/rotate-secret')
  @ApiOperation({ summary: 'Rotate the endpoint signing secret' })
  async rotate(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.endpoints.rotateSecret(tenant.id, id) };
  }

  @Post(':id/test')
  @HttpCode(200)
  @ApiOperation({ summary: 'Send a signed test event to the endpoint' })
  async test(@CurrentTenant() tenant: TenantContext, @Param('id') id: string) {
    return { data: await this.endpoints.sendTest(tenant.id, id) };
  }
}
