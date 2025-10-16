import {
  TimeZoneCoreService,
  InvalidTimeZoneError,
  DSTTransitionError,
  TimeZoneConversionError,
} from '../services/timezone-core.service';

describe('TimeZoneCoreService', () => {
  let service: TimeZoneCoreService;

  beforeEach(() => {
    service = new TimeZoneCoreService();
  });

  describe('convertToUTC', () => {
    it('should convert EST to UTC correctly', () => {
      const localTime = new Date('2025-01-15T14:30:00'); // 2:30 PM
      const result = service.convertToUTC(localTime, 'America/New_York');

      // EST is UTC-5, so 2:30 PM EST should be 7:30 PM UTC
      expect(result.getUTCHours()).toBe(19); // 7 PM UTC
      expect(result.getUTCMinutes()).toBe(30);
    });

    it('should handle UTC timezone correctly', () => {
      const utcTime = new Date('2025-01-15T14:30:00'); // Local time treated as UTC
      const result = service.convertToUTC(utcTime, 'UTC');

      // When converting from UTC to UTC, the time should remain the same
      expect(result.getUTCHours()).toBe(14);
      expect(result.getUTCMinutes()).toBe(30);
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      const localTime = new Date('2025-01-15T14:30:00');

      expect(() => {
        service.convertToUTC(localTime, 'Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('convertFromUTC', () => {
    it('should convert UTC to EST correctly', () => {
      const utcTime = new Date('2025-01-15T19:30:00Z'); // 7:30 PM UTC
      const result = service.convertFromUTC(utcTime, 'America/New_York');

      // UTC 7:30 PM should be 2:30 PM EST (UTC-5)
      expect(result.getHours()).toBe(14); // 2 PM local
      expect(result.getMinutes()).toBe(30);
    });

    it('should handle different timezones correctly', () => {
      const utcTime = new Date('2025-01-15T12:00:00Z'); // Noon UTC

      const nyTime = service.convertFromUTC(utcTime, 'America/New_York');
      const londonTime = service.convertFromUTC(utcTime, 'Europe/London');
      const tokyoTime = service.convertFromUTC(utcTime, 'Asia/Tokyo');

      // EST is UTC-5, GMT is UTC+0, JST is UTC+9
      expect(nyTime.getHours()).toBe(7); // 7 AM EST
      expect(londonTime.getHours()).toBe(12); // 12 PM GMT
      expect(tokyoTime.getHours()).toBe(21); // 9 PM JST
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      const utcTime = new Date('2025-01-15T19:30:00Z');

      expect(() => {
        service.convertFromUTC(utcTime, 'Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('validateTimeZone', () => {
    it('should return true for supported timezones', () => {
      expect(service.validateTimeZone('America/New_York')).toBe(true);
      expect(service.validateTimeZone('Europe/London')).toBe(true);
      expect(service.validateTimeZone('Asia/Tokyo')).toBe(true);
      expect(service.validateTimeZone('UTC')).toBe(true);
    });

    it('should throw InvalidTimeZoneError for empty timezone', () => {
      expect(() => service.validateTimeZone('')).toThrow(InvalidTimeZoneError);
      expect(() => service.validateTimeZone(null as any)).toThrow(
        InvalidTimeZoneError,
      );
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      expect(() => service.validateTimeZone('Invalid/Timezone')).toThrow(
        InvalidTimeZoneError,
      );
    });

    it('should validate using Intl API for unlisted but valid timezones', () => {
      // This should work even if not in our supported list
      expect(service.validateTimeZone('America/Anchorage')).toBe(true);
    });
  });

  describe('getSupportedTimeZones', () => {
    it('should return array of supported timezones', () => {
      const result = service.getSupportedTimeZones();

      expect(Array.isArray(result)).toBe(true);
      expect(result).toContain('UTC');
      expect(result).toContain('America/New_York');
      expect(result).toContain('Europe/London');
      expect(result).toContain('Asia/Tokyo');
      expect(result.length).toBeGreaterThan(20);
    });

    it('should return a copy of the array (not reference)', () => {
      const result1 = service.getSupportedTimeZones();
      const result2 = service.getSupportedTimeZones();

      expect(result1).not.toBe(result2); // Different references
      expect(result1).toEqual(result2); // Same content
    });
  });

  describe('getTimeZoneOffset', () => {
    it('should return correct offset for different timezones', () => {
      const testDate = new Date('2025-01-15T12:00:00Z'); // Winter date to avoid DST

      const utcOffset = service.getTimeZoneOffset('UTC', testDate);
      const nyOffset = service.getTimeZoneOffset('America/New_York', testDate);
      const londonOffset = service.getTimeZoneOffset('Europe/London', testDate);

      expect(utcOffset).toBe(0);
      expect(nyOffset).toBeLessThan(0); // EST is behind UTC
      expect(londonOffset).toBeGreaterThanOrEqual(0); // GMT/BST is at or ahead of UTC
    });

    it('should use current date when no date provided', () => {
      const result = service.getTimeZoneOffset('UTC');
      expect(typeof result).toBe('number');
      expect(result).toBe(0);
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      expect(() => {
        service.getTimeZoneOffset('Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('getTimeZoneAbbreviation', () => {
    it('should return correct abbreviations for different timezones', () => {
      const testDate = new Date('2025-01-15T12:00:00Z'); // Winter date

      const utcAbbr = service.getTimeZoneAbbreviation('UTC', testDate);
      const nyAbbr = service.getTimeZoneAbbreviation(
        'America/New_York',
        testDate,
      );

      expect(utcAbbr).toBe('UTC');
      expect(nyAbbr).toMatch(/EST|EDT/); // Could be either depending on DST
    });

    it('should use current date when no date provided', () => {
      const result = service.getTimeZoneAbbreviation('UTC');
      expect(typeof result).toBe('string');
      expect(result).toBe('UTC');
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      expect(() => {
        service.getTimeZoneAbbreviation('Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('formatInTimeZone', () => {
    it('should format date in specified timezone', () => {
      const testDate = new Date('2025-01-15T19:30:00Z'); // 7:30 PM UTC

      const utcFormatted = service.formatInTimeZone(testDate, 'UTC');
      const nyFormatted = service.formatInTimeZone(
        testDate,
        'America/New_York',
      );

      expect(utcFormatted).toMatch(/2025-01-15 19:30:00/);
      expect(nyFormatted).toMatch(/2025-01-15 14:30:00/); // EST is UTC-5
    });

    it('should use custom format string', () => {
      const testDate = new Date('2025-01-15T19:30:00Z');

      const result = service.formatInTimeZone(testDate, 'UTC', 'yyyy-MM-dd');

      expect(result).toBe('2025-01-15');
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      const testDate = new Date();

      expect(() => {
        service.formatInTimeZone(testDate, 'Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('isDSTTransition', () => {
    it('should return false for normal dates', () => {
      const normalDate = new Date('2025-01-15T12:00:00'); // Winter date

      const result = service.isDSTTransition(normalDate, 'America/New_York');

      expect(result).toBe(false);
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      const testDate = new Date('2025-01-15T12:00:00');

      expect(() => {
        service.isDSTTransition(testDate, 'Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });

    it('should return false for UTC (no DST)', () => {
      const testDate = new Date('2025-03-09T02:00:00'); // DST transition date in US

      const result = service.isDSTTransition(testDate, 'UTC');

      expect(result).toBe(false);
    });
  });
});
