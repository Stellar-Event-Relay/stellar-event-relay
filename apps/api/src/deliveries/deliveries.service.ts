import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type {
  ListDeliveriesQuery,
  ReplayDeliveriesInput,
  StatsSummary,
} from '@stellar-relay/shared';
import { AuditService } from '../common/audit/audit.service';
import { ApiError } from '../common/http/api-error';
import { cursorWhere, decodeCursor, encodeCursor } from '../common/http/pagination';
import { toDeliveryDetail, toDeliverySummary } from '../common/serializers';
import { PrismaService } from '../prisma/prisma.service';

const deliveryInclude = {
  event: true,
  endpoint: { select: { id: true, name: true, url: true } },
} satisfies Prisma.DeliveryInclude;

@Injectable()
export class DeliveriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(tenantId: string, query: ListDeliveriesQuery) {
    return this.pageDeliveries(tenantId, query);
  }

  async deadLetters(tenantId: string, query: ListDeliveriesQuery) {
    return this.pageDeliveries(tenantId, { ...query, status: 'dead' });
  }

  async get(tenantId: string, id: string) {
    const delivery = await this.prisma.delivery.findFirst({
      where: { id, endpoint: { tenantId } },
      include: {
        ...deliveryInclude,
        attempts: { orderBy: { attemptNumber: 'asc' } },
      },
    });
    if (!delivery) {
      throw ApiError.notFound('delivery_not_found', 'Delivery not found');
    }
    return toDeliveryDetail(delivery);
  }

  async replay(tenantId: string, id: string) {
    const delivery = await this.prisma.delivery.findFirst({
      where: { id, endpoint: { tenantId } },
    });
    if (!delivery) {
      throw ApiError.notFound('delivery_not_found', 'Delivery not found');
    }
    const replayed = await this.createReplay(delivery);
    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'delivery.replayed',
      targetType: 'delivery',
      targetId: delivery.id,
      metadata: { replayDeliveryId: replayed.id, generation: replayed.generation },
    });
    return replayed;
  }

  async replayMany(tenantId: string, input: ReplayDeliveriesInput) {
    const ids = [...new Set(input.deliveryIds)];
    const deliveries = await this.prisma.delivery.findMany({
      where: { id: { in: ids }, endpoint: { tenantId } },
    });
    if (deliveries.length !== ids.length) {
      throw ApiError.notFound(
        'delivery_not_found',
        'One or more deliveries do not exist for this tenant',
      );
    }

    const replayed = [];
    for (const delivery of deliveries) {
      replayed.push(await this.createReplay(delivery));
    }

    await this.audit.record({
      tenantId,
      actor: `tenant:${tenantId}`,
      action: 'delivery.replayed_bulk',
      targetType: 'delivery',
      metadata: { count: replayed.length, deliveryIds: deliveries.map((item) => item.id) },
    });

    return {
      replayed: replayed.length,
      deliveryIds: replayed.map((item) => item.id),
    };
  }

  async stats(tenantId: string): Promise<StatsSummary> {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const tenantDelivery: Prisma.DeliveryWhereInput = { endpoint: { tenantId } };

    const [
      endpoints,
      activeEndpoints,
      subscriptions,
      events24h,
      deliveries24h,
      succeeded24h,
      deadLetters,
      pendingDeliveries,
    ] = await Promise.all([
      this.prisma.endpoint.count({ where: { tenantId } }),
      this.prisma.endpoint.count({ where: { tenantId, status: 'active' } }),
      this.prisma.subscription.count({ where: { endpoint: { tenantId } } }),
      this.prisma.event.count({
        where: { createdAt: { gte: since }, deliveries: { some: { endpoint: { tenantId } } } },
      }),
      this.prisma.delivery.count({
        where: { ...tenantDelivery, createdAt: { gte: since } },
      }),
      this.prisma.delivery.count({
        where: { ...tenantDelivery, status: 'succeeded', createdAt: { gte: since } },
      }),
      this.prisma.delivery.count({ where: { ...tenantDelivery, status: 'dead' } }),
      this.prisma.delivery.count({
        where: {
          ...tenantDelivery,
          status: { in: ['pending', 'delivering', 'retrying'] },
        },
      }),
    ]);

    return {
      endpoints,
      activeEndpoints,
      subscriptions,
      events24h,
      deliveries24h,
      succeeded24h,
      deadLetters,
      pendingDeliveries,
      successRate24h: deliveries24h === 0 ? 0 : Number((succeeded24h / deliveries24h).toFixed(4)),
    };
  }

  private async pageDeliveries(tenantId: string, query: ListDeliveriesQuery) {
    const cursor = decodeCursor(query.cursor);
    const where: Prisma.DeliveryWhereInput = {
      endpoint: { tenantId },
    };
    if (query.status) {
      where.status = query.status;
    }
    if (query.endpointId) {
      where.endpointId = query.endpointId;
    }
    const cursorFilter = cursorWhere(cursor);
    if (cursorFilter) {
      where.AND = [cursorFilter];
    }

    const rows = await this.prisma.delivery.findMany({
      where,
      include: deliveryInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
    });

    const page = rows.slice(0, query.limit);
    return {
      items: page.map(toDeliverySummary),
      nextCursor:
        rows.length > query.limit && page.length > 0 ? encodeCursor(page[page.length - 1]!) : null,
    };
  }

  private async createReplay(delivery: {
    eventId: string;
    endpointId: string;
    maxAttempts: number;
  }) {
    const max = await this.prisma.delivery.aggregate({
      where: { eventId: delivery.eventId, endpointId: delivery.endpointId },
      _max: { generation: true },
    });
    return this.prisma.delivery.create({
      data: {
        eventId: delivery.eventId,
        endpointId: delivery.endpointId,
        maxAttempts: delivery.maxAttempts,
        nextAttemptAt: new Date(),
        generation: (max._max.generation ?? 0) + 1,
      },
      include: deliveryInclude,
    });
  }
}
