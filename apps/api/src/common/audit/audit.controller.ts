import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CurrentTenant } from '../auth/auth.module';
import { TenantGuard } from '../auth/auth.guards';
import type { TenantContext } from '../auth/tenant-context';
import { ZodValidationPipe } from '../http/zod-validation.pipe';
import { AuditService } from './audit.service';

const listAuditQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().optional(),
  action: z.string().trim().min(1).max(80).optional(),
});

type ListAuditQueryInput = z.infer<typeof listAuditQuerySchema>;

@ApiTags('audit')
@ApiSecurity('tenant-api-key')
@UseGuards(TenantGuard)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({ summary: 'List tenant audit log entries' })
  async list(
    @CurrentTenant() tenant: TenantContext,
    @Query(new ZodValidationPipe(listAuditQuerySchema)) query: ListAuditQueryInput,
  ) {
    return { data: await this.audit.list(tenant.id, query) };
  }
}
