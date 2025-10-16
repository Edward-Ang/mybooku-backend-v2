import { Module } from '@nestjs/common';
import { WeekFilterService } from './services/week-filter.service';

@Module({
  providers: [WeekFilterService],
  exports: [WeekFilterService],
})
export class CommonModule {}
