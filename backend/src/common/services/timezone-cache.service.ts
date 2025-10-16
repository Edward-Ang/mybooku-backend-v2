import { Injectable, Logger } from '@nestjs/common';

/**
 * Cache entry interface for timezone conversions
 */
interface TimeZoneCacheEntry {
  result: Date;
  timestamp: number;
  ttl: number;
}

/**
 * Cache entry interface for business timezones
 */
interface BusinessTimeZoneCacheEntry {
  timeZone: string;
  timestamp: number;
  ttl: number;
}

/**
 * Cache service for timezone operations to improve performance
 * Implements requirements 3.2, 3.3, 7.1, 7.2
 */
@Injectable()
export class TimeZoneCacheService {
  private readonly logger = new Logger(TimeZoneCacheService.name);

  // Cache for timezone conversion results
  private readonly conversionCache = new Map<string, TimeZoneCacheEntry>();

  // Cache for business timezones
  private readonly businessTimeZoneCache = new Map<
    string,
    BusinessTimeZoneCacheEntry
  >();

  // Cache for timezone validation results
  private readonly validationCache = new Map<string, boolean>();

  // Cache configuration
  private readonly CONVERSION_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private readonly BUSINESS_TIMEZONE_CACHE_TTL = 30 * 60 * 1000; // 30 minutes
  private readonly VALIDATION_CACHE_TTL = 60 * 60 * 1000; // 1 hour
  private readonly MAX_CACHE_SIZE = 1000;

  // Cache cleanup interval
  private cleanupInterval: NodeJS.Timeout;

  constructor() {
    // Start cache cleanup interval
    this.cleanupInterval = setInterval(
      () => {
        this.cleanupExpiredEntries();
      },
      5 * 60 * 1000,
    ); // Cleanup every 5 minutes
  }

  /**
   * Generate cache key for timezone conversion
   */
  private generateConversionCacheKey(
    dateTime: Date,
    fromTimeZone: string,
    toTimeZone: string,
  ): string {
    try {
      // Use date string and timezones to create a unique key
      // Round to nearest minute to improve cache hit rate
      const roundedTime = new Date(dateTime);

      // Check if date is valid
      if (isNaN(roundedTime.getTime())) {
        return `invalid_date_${Date.now()}_${fromTimeZone}_${toTimeZone}`;
      }

      roundedTime.setSeconds(0, 0);
      return `${roundedTime.toISOString()}_${fromTimeZone}_${toTimeZone}`;
    } catch (error) {
      // Fallback for invalid dates
      return `invalid_date_${Date.now()}_${fromTimeZone}_${toTimeZone}`;
    }
  }

  /**
   * Get cached timezone conversion result
   */
  getCachedConversion(
    dateTime: Date,
    fromTimeZone: string,
    toTimeZone: string,
  ): Date | null {
    const key = this.generateConversionCacheKey(
      dateTime,
      fromTimeZone,
      toTimeZone,
    );
    const entry = this.conversionCache.get(key);

    if (!entry) {
      return null;
    }

    // Check if entry has expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.conversionCache.delete(key);
      return null;
    }

    return entry.result;
  }

  /**
   * Cache timezone conversion result
   */
  setCachedConversion(
    dateTime: Date,
    fromTimeZone: string,
    toTimeZone: string,
    result: Date,
  ): void {
    // Check cache size limit
    if (this.conversionCache.size >= this.MAX_CACHE_SIZE) {
      this.evictOldestConversionEntries();
    }

    const key = this.generateConversionCacheKey(
      dateTime,
      fromTimeZone,
      toTimeZone,
    );
    const entry: TimeZoneCacheEntry = {
      result,
      timestamp: Date.now(),
      ttl: this.CONVERSION_CACHE_TTL,
    };

    this.conversionCache.set(key, entry);
  }

  /**
   * Get cached business timezone
   */
  getCachedBusinessTimeZone(businessId: string): string | null {
    const entry = this.businessTimeZoneCache.get(businessId);

    if (!entry) {
      return null;
    }

    // Check if entry has expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.businessTimeZoneCache.delete(businessId);
      return null;
    }

    return entry.timeZone;
  }

  /**
   * Cache business timezone
   */
  setCachedBusinessTimeZone(businessId: string, timeZone: string): void {
    // Check cache size limit
    if (this.businessTimeZoneCache.size >= this.MAX_CACHE_SIZE) {
      this.evictOldestBusinessTimeZoneEntries();
    }

    const entry: BusinessTimeZoneCacheEntry = {
      timeZone,
      timestamp: Date.now(),
      ttl: this.BUSINESS_TIMEZONE_CACHE_TTL,
    };

    this.businessTimeZoneCache.set(businessId, entry);
  }

  /**
   * Invalidate business timezone cache for a specific business
   */
  invalidateBusinessTimeZone(businessId: string): void {
    this.businessTimeZoneCache.delete(businessId);
    this.logger.debug(
      `Invalidated business timezone cache for business: ${businessId}`,
    );
  }

  /**
   * Get cached timezone validation result
   */
  getCachedValidation(timeZone: string): boolean | null {
    return this.validationCache.get(timeZone) ?? null;
  }

  /**
   * Cache timezone validation result
   */
  setCachedValidation(timeZone: string, isValid: boolean): void {
    // Check cache size limit
    if (this.validationCache.size >= this.MAX_CACHE_SIZE) {
      this.evictOldestValidationEntries();
    }

    this.validationCache.set(timeZone, isValid);
  }

  /**
   * Clear all caches
   */
  clearAllCaches(): void {
    this.conversionCache.clear();
    this.businessTimeZoneCache.clear();
    this.validationCache.clear();
    this.logger.debug('All timezone caches cleared');
  }

  /**
   * Clear specific cache type
   */
  clearCache(type: 'conversion' | 'business' | 'validation'): void {
    switch (type) {
      case 'conversion':
        this.conversionCache.clear();
        break;
      case 'business':
        this.businessTimeZoneCache.clear();
        break;
      case 'validation':
        this.validationCache.clear();
        break;
    }
    this.logger.debug(`Cleared ${type} cache`);
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): {
    conversion: { size: number; maxSize: number };
    business: { size: number; maxSize: number };
    validation: { size: number; maxSize: number };
  } {
    return {
      conversion: {
        size: this.conversionCache.size,
        maxSize: this.MAX_CACHE_SIZE,
      },
      business: {
        size: this.businessTimeZoneCache.size,
        maxSize: this.MAX_CACHE_SIZE,
      },
      validation: {
        size: this.validationCache.size,
        maxSize: this.MAX_CACHE_SIZE,
      },
    };
  }

  /**
   * Cleanup expired cache entries
   */
  private cleanupExpiredEntries(): void {
    const now = Date.now();
    let cleanedCount = 0;

    // Cleanup conversion cache
    for (const [key, entry] of this.conversionCache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.conversionCache.delete(key);
        cleanedCount++;
      }
    }

    // Cleanup business timezone cache
    for (const [key, entry] of this.businessTimeZoneCache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.businessTimeZoneCache.delete(key);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.logger.debug(`Cleaned up ${cleanedCount} expired cache entries`);
    }
  }

  /**
   * Evict oldest conversion cache entries when cache is full
   */
  private evictOldestConversionEntries(): void {
    const entries = Array.from(this.conversionCache.entries());
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);

    // Remove oldest 10% of entries
    const toRemove = Math.floor(entries.length * 0.1);
    for (let i = 0; i < toRemove; i++) {
      this.conversionCache.delete(entries[i][0]);
    }

    this.logger.debug(`Evicted ${toRemove} oldest conversion cache entries`);
  }

  /**
   * Evict oldest business timezone cache entries when cache is full
   */
  private evictOldestBusinessTimeZoneEntries(): void {
    const entries = Array.from(this.businessTimeZoneCache.entries());
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);

    // Remove oldest 10% of entries
    const toRemove = Math.floor(entries.length * 0.1);
    for (let i = 0; i < toRemove; i++) {
      this.businessTimeZoneCache.delete(entries[i][0]);
    }

    this.logger.debug(
      `Evicted ${toRemove} oldest business timezone cache entries`,
    );
  }

  /**
   * Evict oldest validation cache entries when cache is full
   */
  private evictOldestValidationEntries(): void {
    const entries = Array.from(this.validationCache.entries());

    // Remove oldest 10% of entries (validation cache doesn't have timestamps)
    const toRemove = Math.floor(entries.length * 0.1);
    for (let i = 0; i < toRemove; i++) {
      this.validationCache.delete(entries[i][0]);
    }

    this.logger.debug(`Evicted ${toRemove} oldest validation cache entries`);
  }

  /**
   * Cleanup resources on service destruction
   */
  onModuleDestroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.clearAllCaches();
  }
}
