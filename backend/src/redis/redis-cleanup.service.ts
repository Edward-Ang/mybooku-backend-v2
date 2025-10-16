import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { RedisService } from './redis.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Business } from '../business/entities/business.entity';

@Injectable()
export class RedisCleanupService {
  private readonly logger = new Logger(RedisCleanupService.name);

  constructor(
    private readonly redisService: RedisService,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
  ) {}

  /**
   * Clean up expired bookings from Redis every hour
   * This removes bookings that have already ended to keep Redis memory efficient
   */
  @Cron(CronExpression.EVERY_HOUR)
  async cleanupExpiredBookings() {
    this.logger.log('Starting cleanup of expired bookings from Redis...');

    try {
      // Get all businesses with maxConcurrentBookings set
      const businesses = await this.businessRepository
        .createQueryBuilder('business')
        .where('business.maxConcurrentBookings IS NOT NULL')
        .andWhere('business.maxConcurrentBookings > 0')
        .select(['business.id'])
        .getMany();

      let totalRemoved = 0;

      // Clean up expired bookings for each business
      for (const business of businesses) {
        const removed = await this.redisService.cleanupExpiredBookings(business.id);
        totalRemoved += removed;
      }

      this.logger.log(
        `Cleanup complete. Removed ${totalRemoved} expired bookings from ${businesses.length} businesses`,
      );
    } catch (error) {
      this.logger.error('Error during Redis cleanup:', error);
    }
  }
}
