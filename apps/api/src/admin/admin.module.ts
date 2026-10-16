import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { IngestModule } from '../ingest/ingest.module';

@Module({
  imports: [IngestModule],
  controllers: [AdminController],
})
export class AdminModule {}
