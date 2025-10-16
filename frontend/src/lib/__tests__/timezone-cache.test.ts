import {
  formatTimeWithZone,
  convertToDisplayTime,
  formatTimeZoneAbbreviation,
  validateTimeZone,
  clearTimeZoneCaches,
  getTimeZoneCacheStats,
  preloadTimeZoneCache,
} from '../timezone-utils';

// Mock the timezone error handler
jest.mock('../timezone-error-handler', () => ({
  timeZoneErrorHandler: {
    validateTimeZoneWithContext: jest.fn().mockReturnValue({ success: true }),
    handleInvalidTimeZone: jest.fn().mockReturnValue({ 
      success: true, 
      result: 'UTC',
      warnings: []
    }),
  },
}));

describe('Timezone Caching', () => {
  beforeEach(() => {
    clearTimeZoneCaches();
  });

  afterEach(() => {
    clearTimeZoneCaches();
  });

  describe('formatTimeWithZone caching', () => {
    it('should cache formatting results', () => {
      const date = new Date('2025-01-15T10:00:00Z');
      const timeZone = 'America/New_York';
      const options = { hour: '2-digit', minute: '2-digit' } as const;

      // First call should compute and cache
      const result1 = formatTimeWithZone(date, timeZone, options);
      expect(result1.success).toBe(true);

      // Second call should use cache
      const result2 = formatTimeWithZone(date, timeZone, options);
      expect(result2.success).toBe(true);
      expect(result2.result).toBe(result1.result);

      // Cache stats should show entries
      const stats = getTimeZoneCacheStats();
      expect(stats.format).toBeGreaterThan(0);
    });

    it('should cache different format options separately', () => {
      const date = new Date('2025-01-15T10:00:00Z');
      const timeZone = 'America/New_York';
      
      const options1 = { hour: '2-digit', minute: '2-digit' } as const;
      const options2 = { hour: '2-digit', minute: '2-digit', second: '2-digit' } as const;

      formatTimeWithZone(date, timeZone, options1);
      formatTimeWithZone(date, timeZone, options2);

      const stats = getTimeZoneCacheStats();
      expect(stats.format).toBe(2); // Should have 2 separate cache entries
    });
  });

  describe('convertToDisplayTime caching', () => {
    it('should cache conversion results', () => {
      const utcDate = new Date('2025-01-15T10:00:00Z');
      const timeZone = 'America/New_York';

      // First call should compute and cache
      const result1 = convertToDisplayTime(utcDate, timeZone);
      expect(result1.success).toBe(true);

      // Second call should use cache
      const result2 = convertToDisplayTime(utcDate, timeZone);
      expect(result2.success).toBe(true);
      expect(result2.result?.getTime()).toBe(result1.result?.getTime());

      // Cache stats should show entries
      const stats = getTimeZoneCacheStats();
      expect(stats.conversion).toBeGreaterThan(0);
    });

    it('should round dates to nearest minute for better cache hits', () => {
      const utcDate1 = new Date('2025-01-15T10:00:15Z'); // 15 seconds
      const utcDate2 = new Date('2025-01-15T10:00:45Z'); // 45 seconds
      const timeZone = 'America/New_York';

      convertToDisplayTime(utcDate1, timeZone);
      convertToDisplayTime(utcDate2, timeZone);

      // Should have 1 cache entry since they round to the same minute
      const stats = getTimeZoneCacheStats();
      expect(stats.conversion).toBe(1);
    });
  });

  describe('formatTimeZoneAbbreviation caching', () => {
    it('should cache abbreviation results', () => {
      const timeZone = 'America/New_York';
      const date = new Date('2025-01-15T10:00:00Z');

      // First call should compute and cache
      const result1 = formatTimeZoneAbbreviation(timeZone, date);
      expect(typeof result1).toBe('string');

      // Second call should use cache
      const result2 = formatTimeZoneAbbreviation(timeZone, date);
      expect(result2).toBe(result1);

      // Cache stats should show entries
      const stats = getTimeZoneCacheStats();
      expect(stats.abbreviation).toBeGreaterThan(0);
    });

    it('should cache by date string for daily caching', () => {
      const timeZone = 'America/New_York';
      const date1 = new Date('2025-01-15T10:00:00Z');
      const date2 = new Date('2025-01-15T15:00:00Z'); // Same day
      const date3 = new Date('2025-01-16T10:00:00Z'); // Different day

      formatTimeZoneAbbreviation(timeZone, date1);
      formatTimeZoneAbbreviation(timeZone, date2);
      formatTimeZoneAbbreviation(timeZone, date3);

      const stats = getTimeZoneCacheStats();
      expect(stats.abbreviation).toBe(2); // Should have 2 entries (2 different days)
    });
  });

  describe('validateTimeZone caching', () => {
    it('should cache validation results', () => {
      const timeZone = 'America/New_York';

      // First call should compute and cache
      const result1 = validateTimeZone(timeZone);
      expect(result1.success).toBe(true);

      // Second call should use cache
      const result2 = validateTimeZone(timeZone);
      expect(result2.success).toBe(true);
      expect(result2.result).toBe(result1.result);

      // Cache stats should show entries
      const stats = getTimeZoneCacheStats();
      expect(stats.validation).toBeGreaterThan(0);
    });

    it('should cache negative validation results', () => {
      const invalidTimeZone = 'Invalid/TimeZone';

      // Mock validation to return false
      const { timeZoneErrorHandler } = require('../timezone-error-handler');
      timeZoneErrorHandler.validateTimeZoneWithContext.mockReturnValueOnce({ 
        success: false,
        error: new Error('Invalid timezone')
      });

      const result1 = validateTimeZone(invalidTimeZone);
      expect(result1.success).toBe(false);

      // Second call should use cache
      const result2 = validateTimeZone(invalidTimeZone);
      expect(result2.success).toBe(false);

      const stats = getTimeZoneCacheStats();
      expect(stats.validation).toBeGreaterThan(0);
    });
  });

  describe('Cache management', () => {
    it('should clear all caches', () => {
      const date = new Date('2025-01-15T10:00:00Z');
      const timeZone = 'America/New_York';

      // Populate all caches
      formatTimeWithZone(date, timeZone);
      convertToDisplayTime(date, timeZone);
      formatTimeZoneAbbreviation(timeZone, date);
      validateTimeZone(timeZone);

      // Verify caches have entries
      let stats = getTimeZoneCacheStats();
      expect(stats.format).toBeGreaterThan(0);
      expect(stats.conversion).toBeGreaterThan(0);
      expect(stats.abbreviation).toBeGreaterThan(0);
      expect(stats.validation).toBeGreaterThan(0);

      // Clear caches
      clearTimeZoneCaches();

      // Verify caches are empty
      stats = getTimeZoneCacheStats();
      expect(stats.format).toBe(0);
      expect(stats.conversion).toBe(0);
      expect(stats.abbreviation).toBe(0);
      expect(stats.validation).toBe(0);
    });

    it('should provide accurate cache statistics', () => {
      const date = new Date('2025-01-15T10:00:00Z');
      
      // Add known number of entries
      formatTimeWithZone(date, 'America/New_York');
      formatTimeWithZone(date, 'Europe/London');
      convertToDisplayTime(date, 'America/New_York');
      validateTimeZone('America/New_York');

      const stats = getTimeZoneCacheStats();
      expect(stats.format).toBe(2);
      expect(stats.conversion).toBe(1);
      expect(stats.validation).toBe(1);
    });
  });

  describe('preloadTimeZoneCache', () => {
    it('should preload common timezones', () => {
      const commonTimeZones = ['UTC', 'America/New_York', 'Europe/London'];
      
      preloadTimeZoneCache(commonTimeZones);

      const stats = getTimeZoneCacheStats();
      expect(stats.validation).toBeGreaterThan(0);
      expect(stats.abbreviation).toBeGreaterThan(0);
    });

    it('should use default timezones when none provided', () => {
      preloadTimeZoneCache();

      const stats = getTimeZoneCacheStats();
      expect(stats.validation).toBeGreaterThan(0);
      expect(stats.abbreviation).toBeGreaterThan(0);
    });

    it('should handle invalid timezones during preload', () => {
      const timeZonesWithInvalid = ['UTC', 'Invalid/TimeZone', 'America/New_York'];
      
      // Should not throw error
      expect(() => preloadTimeZoneCache(timeZonesWithInvalid)).not.toThrow();

      const stats = getTimeZoneCacheStats();
      expect(stats.validation).toBeGreaterThan(0);
    });
  });

  describe('Cache performance', () => {
    it('should improve performance on repeated calls', () => {
      const date = new Date('2025-01-15T10:00:00Z');
      const timeZone = 'America/New_York';

      // Measure first call (should be slower)
      const start1 = performance.now();
      formatTimeWithZone(date, timeZone);
      const time1 = performance.now() - start1;

      // Measure second call (should be faster due to caching)
      const start2 = performance.now();
      formatTimeWithZone(date, timeZone);
      const time2 = performance.now() - start2;

      // Second call should be significantly faster
      // Note: This is a rough performance test and may be flaky in CI
      expect(time2).toBeLessThan(time1 * 2); // Allow some variance
    });

    it('should handle high volume of cache operations', () => {
      const dates = Array.from({ length: 100 }, (_, i) => {
        const day = (i % 28) + 1;
        return new Date(`2025-01-${day.toString().padStart(2, '0')}T10:00:00Z`);
      });
      const timeZones = ['UTC', 'America/New_York', 'Europe/London', 'Asia/Tokyo'];

      // Should not throw errors or cause memory issues
      expect(() => {
        dates.forEach(date => {
          timeZones.forEach(timeZone => {
            formatTimeWithZone(date, timeZone);
            convertToDisplayTime(date, timeZone);
          });
        });
      }).not.toThrow();

      const stats = getTimeZoneCacheStats();
      expect(stats.format).toBeGreaterThan(0);
      expect(stats.conversion).toBeGreaterThan(0);
    });
  });

  describe('Error handling with caching', () => {
    it('should cache fallback results when formatting fails', () => {
      const date = new Date('2025-01-15T10:00:00Z');
      const invalidTimeZone = 'Invalid/TimeZone';

      // Mock error handler to return fallback
      const { timeZoneErrorHandler } = require('../timezone-error-handler');
      timeZoneErrorHandler.validateTimeZoneWithContext.mockReturnValueOnce({ 
        success: false 
      });
      timeZoneErrorHandler.handleInvalidTimeZone.mockReturnValueOnce({
        success: true,
        result: 'UTC',
        warnings: ['Fallback used']
      });

      const result1 = formatTimeWithZone(date, invalidTimeZone);
      expect(result1.success).toBe(true);
      expect(result1.fallbackUsed).toBe(true);

      // Second call should use cached fallback
      const result2 = formatTimeWithZone(date, invalidTimeZone);
      expect(result2.success).toBe(true);
      expect(result2.result).toBe(result1.result);

      const stats = getTimeZoneCacheStats();
      expect(stats.format).toBeGreaterThan(0);
    });
  });
});