import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RedisService } from './redis.service';
import { RedisCleanupService } from './redis-cleanup.service';
import { Business } from '../business/entities/business.entity';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Business])],
  providers: [RedisService, RedisCleanupService],
  exports: [RedisService],
})
export class RedisModule {}
