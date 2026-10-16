import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { cursorWhere, decodeCursor, encodeCursor } from '../http/pagination';
import { toAuditLogSummary } from '../serializers';

export interface AuditEntry {
  tenantId: string;
  actor: string;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Prisma.InputJsonValue | null;
}

export interface ListAuditQuery {
  limit: number;
  cursor?: string;
  action?: string;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(entry: AuditEntry): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        tenantId: entry.tenantId,
        actor: entry.actor,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        metadata: entry.metadata ?? undefined,
      },
    });
  }

  async list(tenantId: string, query: ListAuditQuery) {
    const cursor = decodeCursor(query.cursor);
    const where: Prisma.AuditLogWhereInput = { tenantId };
    if (query.action) {
      where.action = { startsWith: query.action };
    }
    const cursorFilter = cursorWhere(cursor);
    if (cursorFilter) {
      where.AND = [cursorFilter];
    }

    const rows = await this.prisma.auditLog.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });
    const page = rows.slice(0, query.limit);
    return {
      items: page.map(toAuditLogSummary),
      nextCursor:
        rows.length > query.limit && page.length > 0 ? encodeCursor(page[page.length - 1]!) : null,
    };
  }
}
