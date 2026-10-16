import { Module } from '@nestjs/common';
import { FanoutService } from './fanout.service';
import { HorizonIngestService } from './horizon-ingest.service';
import { SorobanIngestService } from './soroban-ingest.service';

@Module({
  providers: [FanoutService, HorizonIngestService, SorobanIngestService],
  exports: [FanoutService],
})
export class IngestModule {}
