import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import Redis from 'ioredis';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    this.client = new Redis({
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
      password: this.configService.get<string>('REDIS_PASSWORD'),
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    this.client.on('connect', () => {
      this.logger.log('Connected to Redis');
    });

    this.client.on('error', (error) => {
      this.logger.error('Redis connection error:', error);
    });
  }

  /**
   * Acquire a distributed lock
   * @param key The lock key
   * @param ttl Time to live in milliseconds (default: 5000ms)
   * @returns Lock value if acquired, null otherwise
   */
  async acquireLock(key: string, ttl: number = 5000): Promise<string | null> {
    const lockValue = `${Date.now()}-${Math.random()}`;
    try {
      const result = await this.client.set(key, lockValue, 'PX', ttl, 'NX');
      if (result === 'OK') {
        this.logger.debug(`Lock acquired: ${key}`);
        return lockValue;
      }
      this.logger.debug(`Failed to acquire lock: ${key}`);
      return null;
    } catch (error) {
      this.logger.error(`Error acquiring lock for ${key}:`, error);
      return null;
    }
  }

  /**
   * Release a distributed lock
   * @param key The lock key
   * @param lockValue The lock value obtained from acquireLock
   * @returns True if released successfully, false otherwise
   */
  async releaseLock(key: string, lockValue: string): Promise<boolean> {
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;

    try {
      const result = await this.client.eval(script, 1, key, lockValue);
      const released = result === 1;
      if (released) {
        this.logger.debug(`Lock released: ${key}`);
      } else {
        this.logger.debug(`Failed to release lock (may have expired): ${key}`);
      }
      return released;
    } catch (error) {
      this.logger.error(`Error releasing lock for ${key}:`, error);
      return false;
    }
  }

  /**
   * Get date-based Redis keys for a time range
   * A booking can span multiple days, so we need to check all affected dates
   */
  private getDateKeys(businessId: string, startTime: Date, endTime: Date): string[] {
    const keys: string[] = [];
    const start = new Date(startTime);
    start.setHours(0, 0, 0, 0);

    const end = new Date(endTime);
    end.setHours(0, 0, 0, 0);

    // Generate keys for each day the booking spans
    const current = new Date(start);
    while (current <= end) {
      const dateStr = current.toISOString().split('T')[0]; // YYYY-MM-DD format
      keys.push(`booking:concurrent:${businessId}:${dateStr}`);
      current.setDate(current.getDate() + 1);
    }

    return keys;
  }

  /**
   * Add a booking to the concurrent bookings tracking
   * Uses sorted sets to track overlapping time ranges efficiently
   * Stores bookings in date-based keys for better organization and cleanup
   * @param businessId The business ID
   * @param bookingId The booking ID
   * @param startTime Booking start time
   * @param endTime Booking end time
   * @returns Number of concurrent bookings at this time
   */
  async addConcurrentBooking(
    businessId: string,
    bookingId: string,
    startTime: Date,
    endTime: Date,
  ): Promise<number> {
    const startTimestamp = startTime.getTime();
    const endTimestamp = endTime.getTime();

    // Store booking with its time range
    // Format: bookingId:startTime:endTime
    const member = `${bookingId}:${startTimestamp}:${endTimestamp}`;

    // Get all date keys this booking spans
    const keys = this.getDateKeys(businessId, startTime, endTime);

    // Log Redis key structure for visualization
    this.logger.log('📌 Redis Concurrent Booking Tracking:');
    this.logger.log(`   Business ID: ${businessId}`);
    this.logger.log(`   Booking ID: ${bookingId}`);
    this.logger.log(`   Start Time: ${startTime.toISOString()} (${startTimestamp})`);
    this.logger.log(`   End Time: ${endTime.toISOString()} (${endTimestamp})`);
    this.logger.log(`   Redis Keys (${keys.length}):`);
    keys.forEach((key, index) => {
      this.logger.log(`     [${index + 1}] ${key}`);
    });
    this.logger.log(`   Member Value: ${member}`);

    // Add to all relevant date-based sorted sets
    const pipeline = this.client.pipeline();
    for (const key of keys) {
      // Add to sorted set using start time as score for efficient range queries
      pipeline.zadd(key, startTimestamp, member);

      // Set expiry for automatic cleanup (2 days after the date)
      const keyDate = key.split(':').pop(); // Get YYYY-MM-DD
      const keyDateObj = new Date(keyDate + 'T00:00:00Z');
      const expiry = Math.ceil((keyDateObj.getTime() + 2 * 86400000 - Date.now()) / 1000);
      if (expiry > 0) {
        pipeline.expire(key, expiry);
      }
    }
    await pipeline.exec();

    // Count concurrent bookings at this time range
    const count = await this.getConcurrentBookingsCount(businessId, startTime, endTime);
    this.logger.log(`   ✅ Stored successfully. Current concurrent count: ${count}`);

    return count;
  }

  /**
   * Get count of concurrent bookings for a business at a given time range
   * Queries all date-based keys that could contain overlapping bookings
   * @param businessId The business ID
   * @param startTime Booking start time
   * @param endTime Booking end time
   * @returns Number of overlapping bookings
   */
  async getConcurrentBookingsCount(
    businessId: string,
    startTime: Date,
    endTime: Date,
  ): Promise<number> {
    const startTimestamp = startTime.getTime();
    const endTimestamp = endTime.getTime();

    // Get all date keys this time range could overlap with
    const keys = this.getDateKeys(businessId, startTime, endTime);

    this.logger.log('🔍 Querying concurrent bookings:');
    this.logger.log(`   Checking time range: ${startTime.toISOString()} → ${endTime.toISOString()}`);
    this.logger.log(`   Querying ${keys.length} Redis key(s):`);

    // Use Set to track unique booking IDs (avoid double-counting multi-day bookings)
    const uniqueBookings = new Set<string>();

    // Query all relevant date-based keys
    for (const key of keys) {
      // Get all bookings that might overlap
      // Fetch bookings that start before our end time
      const bookings = await this.client.zrangebyscore(
        key,
        '-inf',
        endTimestamp.toString(),
      );

      this.logger.log(`     ${key}: found ${bookings.length} booking(s)`);

      // Check each booking for overlap
      for (const booking of bookings) {
        const parts = booking.split(':');
        if (parts.length === 3) {
          const bookingId = parts[0];
          const bookingStart = parseInt(parts[1]);
          const bookingEnd = parseInt(parts[2]);

          // Check if booking overlaps with our time range
          // Overlap if: booking_start < our_end AND booking_end > our_start
          if (bookingStart < endTimestamp && bookingEnd > startTimestamp) {
            const wasNew = !uniqueBookings.has(bookingId);
            uniqueBookings.add(bookingId);
            this.logger.log(`       - ${bookingId}: ${new Date(bookingStart).toISOString()} → ${new Date(bookingEnd).toISOString()} ${wasNew ? '✓ counted' : '(duplicate)'}`);
          }
        }
      }
    }

    this.logger.log(`   📊 Total unique concurrent bookings: ${uniqueBookings.size}`);
    return uniqueBookings.size;
  }

  /**
   * Remove a booking from concurrent tracking (when cancelled)
   * Removes from all date-based keys it might be in
   * @param businessId The business ID
   * @param bookingId The booking ID
   */
  async removeConcurrentBooking(
    businessId: string,
    bookingId: string,
  ): Promise<void> {
    // We need to search across date keys since we don't know the booking dates
    // Use pattern matching to find all keys for this business
    const pattern = `booking:concurrent:${businessId}:*`;
    const keys = await this.client.keys(pattern);

    const pipeline = this.client.pipeline();
    let found = false;

    for (const key of keys) {
      // Find and remove the booking by ID prefix from each key
      const allBookings = await this.client.zrange(key, 0, -1);
      for (const booking of allBookings) {
        if (booking.startsWith(`${bookingId}:`)) {
          pipeline.zrem(key, booking);
          found = true;
        }
      }
    }

    if (found) {
      await pipeline.exec();
      this.logger.debug(`Removed booking ${bookingId} from concurrent tracking`);
    }
  }

  /**
   * Clean up expired bookings from concurrent tracking
   * Scans date-based keys and removes old bookings
   * @param businessId The business ID
   */
  async cleanupExpiredBookings(businessId: string): Promise<number> {
    const now = Date.now();
    let removed = 0;

    // Find all date-based keys for this business
    const pattern = `booking:concurrent:${businessId}:*`;
    const keys = await this.client.keys(pattern);

    for (const key of keys) {
      // Get all bookings and remove those that have ended
      const allBookings = await this.client.zrange(key, 0, -1);
      const pipeline = this.client.pipeline();

      for (const booking of allBookings) {
        const parts = booking.split(':');
        if (parts.length === 3) {
          const bookingEnd = parseInt(parts[2]);

          // Remove if booking has ended
          if (bookingEnd < now) {
            pipeline.zrem(key, booking);
            removed++;
          }
        }
      }

      // Execute removals for this key
      if (removed > 0) {
        await pipeline.exec();
      }

      // Check if key is now empty or expired and delete it
      const count = await this.client.zcard(key);
      if (count === 0) {
        await this.client.del(key);
      }
    }

    if (removed > 0) {
      this.logger.debug(`Cleaned up ${removed} expired bookings for business ${businessId}`);
    }

    return removed;
  }

  /**
   * Get the Redis client instance
   * @returns Redis client
   */
  getClient(): Redis {
    return this.client;
  }

  async onModuleDestroy() {
    if (this.client) {
      await this.client.quit();
      this.logger.log('Disconnected from Redis');
    }
  }
}
