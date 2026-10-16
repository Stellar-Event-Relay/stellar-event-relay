import { Module } from '@nestjs/common';
import { DeliveriesController } from './deliveries.controller';
import { DeliveriesService } from './deliveries.service';
import { DeliveryWorker } from './delivery.worker';
import { StatsController } from './stats.controller';

@Module({
  controllers: [DeliveriesController, StatsController],
  providers: [DeliveriesService, DeliveryWorker],
})
export class DeliveriesModule {}
