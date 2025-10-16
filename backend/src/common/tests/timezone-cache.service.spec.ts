import { Test, TestingModule } from '@nestjs/testing';
import { TimeZoneCacheService } from '../services/timezone-cache.service';

describe('TimeZoneCacheService', () => {
  let service: TimeZoneCacheService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TimeZoneCacheService],
    }).compile();

    service = module.get<TimeZoneCacheService>(TimeZoneCacheService);
  });

  afterEach(() => {
    service.clearAllCaches();
  });

  afterAll(() => {
    // Clean up the service to stop any intervals
    service.onModuleDestroy();
  });

  describe('Timezone Conversion Caching', () => {
    it('should cache and retrieve timezone conversion results', () => {
      const dateTime = new Date('2025-01-15T10:00:00Z');
      const fromTimeZone = 'America/New_York';
      const toTimeZone = 'UTC';
      const result = new Date('2025-01-15T15:00:00Z');

      // Cache should be empty initially
      expect(
        service.getCachedConversion(dateTime, fromTimeZone, toTimeZone),
      ).toBeNull();

      // Set cache
      service.setCachedConversion(dateTime, fromTimeZone, toTimeZone, result);

      // Should retrieve cached result
      const cachedResult = service.getCachedConversion(
        dateTime,
        fromTimeZone,
        toTimeZone,
      );
      expect(cachedResult).toEqual(result);
    });

    it('should return null for expired conversion cache entries', (done) => {
      const dateTime = new Date('2025-01-15T10:00:00Z');
      const fromTimeZone = 'America/New_York';
      const toTimeZone = 'UTC';
      const result = new Date('2025-01-15T15:00:00Z');

      // Set cache with very short TTL
      service.setCachedConversion(dateTime, fromTimeZone, toTimeZone, result);

      // Manually expire the entry by manipulating the timestamp
      const cacheKey = `${dateTime.toISOString()}_${fromTimeZone}_${toTimeZone}`;
      const cache = (service as any).conversionCache;
      const entry = cache.get(cacheKey);
      if (entry) {
        entry.timestamp = Date.now() - 6 * 60 * 1000; // 6 minutes ago
      }

      // Should return null for expired entry
      expect(
        service.getCachedConversion(dateTime, fromTimeZone, toTimeZone),
      ).toBeNull();
      done();
    });

    it('should handle cache size limits for conversion cache', () => {
      const maxSize = (service as any).MAX_CACHE_SIZE;

      // Fill cache beyond limit
      for (let i = 0; i < maxSize + 10; i++) {
        const day = (i % 28) + 1;
        const dateTime = new Date(
          `2025-01-${day.toString().padStart(2, '0')}T10:00:00Z`,
        );
        const result = new Date(
          `2025-01-${day.toString().padStart(2, '0')}T15:00:00Z`,
        );
        service.setCachedConversion(
          dateTime,
          'America/New_York',
          'UTC',
          result,
        );
      }

      const stats = service.getCacheStats();
      expect(stats.conversion.size).toBeLessThanOrEqual(maxSize);
    });
  });

  describe('Business Timezone Caching', () => {
    it('should cache and retrieve business timezone', () => {
      const businessId = 'business-123';
      const timeZone = 'America/New_York';

      // Cache should be empty initially
      expect(service.getCachedBusinessTimeZone(businessId)).toBeNull();

      // Set cache
      service.setCachedBusinessTimeZone(businessId, timeZone);

      // Should retrieve cached result
      expect(service.getCachedBusinessTimeZone(businessId)).toBe(timeZone);
    });

    it('should invalidate business timezone cache', () => {
      const businessId = 'business-123';
      const timeZone = 'America/New_York';

      // Set cache
      service.setCachedBusinessTimeZone(businessId, timeZone);
      expect(service.getCachedBusinessTimeZone(businessId)).toBe(timeZone);

      // Invalidate cache
      service.invalidateBusinessTimeZone(businessId);
      expect(service.getCachedBusinessTimeZone(businessId)).toBeNull();
    });

    it('should return null for expired business timezone cache entries', () => {
      const businessId = 'business-123';
      const timeZone = 'America/New_York';

      // Set cache
      service.setCachedBusinessTimeZone(businessId, timeZone);

      // Manually expire the entry
      const cache = (service as any).businessTimeZoneCache;
      const entry = cache.get(businessId);
      if (entry) {
        entry.timestamp = Date.now() - 31 * 60 * 1000; // 31 minutes ago
      }

      // Should return null for expired entry
      expect(service.getCachedBusinessTimeZone(businessId)).toBeNull();
    });
  });

  describe('Timezone Validation Caching', () => {
    it('should cache and retrieve timezone validation results', () => {
      const timeZone = 'America/New_York';

      // Cache should be empty initially
      expect(service.getCachedValidation(timeZone)).toBeNull();

      // Set cache
      service.setCachedValidation(timeZone, true);

      // Should retrieve cached result
      expect(service.getCachedValidation(timeZone)).toBe(true);
    });

    it('should cache negative validation results', () => {
      const invalidTimeZone = 'Invalid/TimeZone';

      // Set negative cache
      service.setCachedValidation(invalidTimeZone, false);

      // Should retrieve cached negative result
      expect(service.getCachedValidation(invalidTimeZone)).toBe(false);
    });
  });

  describe('Cache Management', () => {
    it('should clear all caches', () => {
      // Add entries to all caches
      service.setCachedConversion(
        new Date(),
        'UTC',
        'America/New_York',
        new Date(),
      );
      service.setCachedBusinessTimeZone('business-123', 'America/New_York');
      service.setCachedValidation('America/New_York', true);

      // Verify caches have entries
      const statsBefore = service.getCacheStats();
      expect(statsBefore.conversion.size).toBeGreaterThan(0);
      expect(statsBefore.business.size).toBeGreaterThan(0);
      expect(statsBefore.validation.size).toBeGreaterThan(0);

      // Clear all caches
      service.clearAllCaches();

      // Verify caches are empty
      const statsAfter = service.getCacheStats();
      expect(statsAfter.conversion.size).toBe(0);
      expect(statsAfter.business.size).toBe(0);
      expect(statsAfter.validation.size).toBe(0);
    });

    it('should clear specific cache types', () => {
      // Add entries to all caches
      service.setCachedConversion(
        new Date(),
        'UTC',
        'America/New_York',
        new Date(),
      );
      service.setCachedBusinessTimeZone('business-123', 'America/New_York');
      service.setCachedValidation('America/New_York', true);

      // Clear only conversion cache
      service.clearCache('conversion');

      const stats = service.getCacheStats();
      expect(stats.conversion.size).toBe(0);
      expect(stats.business.size).toBeGreaterThan(0);
      expect(stats.validation.size).toBeGreaterThan(0);
    });

    it('should provide accurate cache statistics', () => {
      // Add known number of entries
      service.setCachedConversion(
        new Date(),
        'UTC',
        'America/New_York',
        new Date(),
      );
      service.setCachedConversion(
        new Date(),
        'UTC',
        'Europe/London',
        new Date(),
      );
      service.setCachedBusinessTimeZone('business-123', 'America/New_York');
      service.setCachedValidation('America/New_York', true);

      const stats = service.getCacheStats();
      expect(stats.conversion.size).toBe(2);
      expect(stats.business.size).toBe(1);
      expect(stats.validation.size).toBe(1);
      expect(stats.conversion.maxSize).toBeGreaterThan(0);
    });
  });

  describe('Cache Cleanup', () => {
    it('should cleanup expired entries during periodic cleanup', (done) => {
      const dateTime = new Date();
      const result = new Date();

      // Add entry and manually expire it
      service.setCachedConversion(dateTime, 'UTC', 'America/New_York', result);

      const cache = (service as any).conversionCache;
      const entries = Array.from(cache.entries());
      if (entries.length > 0) {
        const [key, entry] = entries[0];
        entry.timestamp = Date.now() - 6 * 60 * 1000; // 6 minutes ago
      }

      // Trigger cleanup
      (service as any).cleanupExpiredEntries();

      // Entry should be removed
      expect(
        service.getCachedConversion(dateTime, 'UTC', 'America/New_York'),
      ).toBeNull();
      done();
    });

    it('should handle cache eviction when size limit is reached', () => {
      const maxSize = (service as any).MAX_CACHE_SIZE;

      // Fill conversion cache to trigger eviction
      for (let i = 0; i < maxSize + 5; i++) {
        const day = (i % 28) + 1;
        const hour = i % 24;
        const dateTime = new Date(
          `2025-01-${day.toString().padStart(2, '0')}T${hour.toString().padStart(2, '0')}:00:00Z`,
        );
        const result = new Date(dateTime.getTime() + 60000);
        service.setCachedConversion(
          dateTime,
          'UTC',
          'America/New_York',
          result,
        );
      }

      const stats = service.getCacheStats();
      expect(stats.conversion.size).toBeLessThanOrEqual(maxSize);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid cache keys gracefully', () => {
      // These should not throw errors
      expect(() =>
        service.getCachedConversion(
          new Date('invalid'),
          'UTC',
          'America/New_York',
        ),
      ).not.toThrow();
      expect(() => service.getCachedBusinessTimeZone('')).not.toThrow();
      expect(() => service.getCachedValidation('')).not.toThrow();

      // Should return null for invalid inputs
      expect(
        service.getCachedConversion(
          new Date('invalid'),
          'UTC',
          'America/New_York',
        ),
      ).toBeNull();
      expect(service.getCachedBusinessTimeZone('')).toBeNull();
      expect(service.getCachedValidation('')).toBeNull();
    });

    it('should handle null/undefined values gracefully', () => {
      expect(() =>
        service.setCachedValidation('test', null as any),
      ).not.toThrow();
      expect(() =>
        service.setCachedBusinessTimeZone('test', null as any),
      ).not.toThrow();
    });
  });
});
