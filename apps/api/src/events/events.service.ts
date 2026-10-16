import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ListEventsQuery, RelayEventType } from '@stellar-relay/shared';
import { ApiError } from '../common/http/api-error';
import { cursorWhere, decodeCursor, encodeCursor } from '../common/http/pagination';
import { toEventSummary } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListEventsQuery) {
    const cursor = decodeCursor(query.cursor);
    const where: Prisma.EventWhereInput = {
      deliveries: { some: { endpoint: { tenantId } } },
    };
    if (query.type) {
      where.sourceType = sourceTypeFor(query.type);
    }
    const cursorFilter = cursorWhere(cursor);
    if (cursorFilter) {
      where.AND = [cursorFilter];
    }

    const rows = await this.prisma.event.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });

    const page = rows.slice(0, query.limit);
    return {
      items: page.map(toEventSummary),
      nextCursor:
        rows.length > query.limit && page.length > 0 ? encodeCursor(page[page.length - 1]!) : null,
    };
  }

  async get(tenantId: string, id: string) {
    const event = await this.prisma.event.findFirst({
      where: { id, deliveries: { some: { endpoint: { tenantId } } } },
    });
    if (!event) {
      throw ApiError.notFound('event_not_found', 'Event not found');
    }
    return toEventSummary(event);
  }
}

function sourceTypeFor(type: RelayEventType): 'payment' | 'contract_event' {
  return type === 'payment.received' ? 'payment' : 'contract_event';
}
