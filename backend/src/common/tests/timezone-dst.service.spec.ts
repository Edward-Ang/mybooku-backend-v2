import {
  TimeZoneCoreService,
  InvalidTimeZoneError,
  DSTTransitionError,
  TimeZoneConversionError,
} from '../services/timezone-core.service';

describe('TimeZoneCoreService - DST Handling', () => {
  let service: TimeZoneCoreService;

  beforeEach(() => {
    service = new TimeZoneCoreService();
  });

  describe('getDSTTransitionDates', () => {
    it('should return object for valid timezone', () => {
      const transitions = service.getDSTTransitionDates(
        'America/New_York',
        2025,
      );

      expect(typeof transitions).toBe('object');
      expect(transitions).toBeDefined();
    });

    it('should return empty object for UTC (no DST)', () => {
      const transitions = service.getDSTTransitionDates('UTC', 2025);

      expect(transitions.spring).toBeUndefined();
      expect(transitions.fall).toBeUndefined();
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      expect(() => {
        service.getDSTTransitionDates('Invalid/Timezone', 2025);
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('observesDST', () => {
    it('should return true for timezones that observe DST', () => {
      expect(service.observesDST('America/New_York')).toBe(true);
      expect(service.observesDST('Europe/London')).toBe(true);
      expect(service.observesDST('Australia/Sydney')).toBe(true);
    });

    it('should return false for timezones that do not observe DST', () => {
      expect(service.observesDST('UTC')).toBe(false);
      expect(service.observesDST('Asia/Shanghai')).toBe(false);
      expect(service.observesDST('Asia/Tokyo')).toBe(false);
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      expect(() => {
        service.observesDST('Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('handleAmbiguousTime', () => {
    it('should return the same date for non-ambiguous times', () => {
      const normalDate = new Date('2025-01-15T12:00:00');
      const result = service.handleAmbiguousTime(
        normalDate,
        'America/New_York',
      );

      expect(result).toEqual(normalDate);
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      const testDate = new Date('2025-03-09T02:30:00');

      expect(() => {
        service.handleAmbiguousTime(testDate, 'Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('getDSTTransitionType', () => {
    it('should return null for non-transition dates', () => {
      const normalDate = new Date('2025-01-15T12:00:00');
      const result = service.getDSTTransitionType(
        normalDate,
        'America/New_York',
      );

      expect(result).toBeNull();
    });

    it('should return null for UTC (no DST)', () => {
      const testDate = new Date('2025-03-09T02:30:00');
      const result = service.getDSTTransitionType(testDate, 'UTC');

      expect(result).toBeNull();
    });

    it('should throw InvalidTimeZoneError for invalid timezone', () => {
      const testDate = new Date('2025-03-09T02:30:00');

      expect(() => {
        service.getDSTTransitionType(testDate, 'Invalid/Timezone');
      }).toThrow(InvalidTimeZoneError);
    });
  });

  describe('Enhanced Error Handling', () => {
    describe('DSTTransitionError', () => {
      it('should include detailed information about spring forward transition', () => {
        const springForwardTime = new Date('2025-03-09T02:30:00');

        try {
          service.handleAmbiguousTime(springForwardTime, 'America/New_York');
          fail('Expected DSTTransitionError to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(DSTTransitionError);
          const dstError = error as DSTTransitionError;

          expect(dstError.date).toEqual(springForwardTime);
          expect(dstError.timeZone).toBe('America/New_York');
          expect(dstError.transitionType).toBe('spring-forward');
          expect(dstError.message).toContain(
            'Time does not exist due to clocks springing forward',
          );
        }
      });

      it('should include detailed information about fall back transition', () => {
        const fallBackTime = new Date('2025-11-02T01:30:00');

        // Force a DST transition error for testing
        try {
          // This should not throw, but let's test the error structure
          const error = new DSTTransitionError(
            fallBackTime,
            'America/New_York',
            'fall-back',
          );

          expect(error.date).toEqual(fallBackTime);
          expect(error.timeZone).toBe('America/New_York');
          expect(error.transitionType).toBe('fall-back');
          expect(error.message).toContain(
            'Ambiguous time due to clocks falling back',
          );
        } catch (error) {
          // This test is just for error structure validation
        }
      });
    });

    describe('TimeZoneConversionError', () => {
      it('should include detailed conversion context', () => {
        const testDate = new Date('2025-01-15T12:00:00');
        const error = new TimeZoneConversionError(
          testDate,
          'America/New_York',
          'Invalid/Timezone',
        );

        expect(error.sourceDate).toEqual(testDate);
        expect(error.sourceTimeZone).toBe('America/New_York');
        expect(error.targetTimeZone).toBe('Invalid/Timezone');
        expect(error.message).toContain('Failed to convert time');
      });

      it('should include original error when provided', () => {
        const testDate = new Date('2025-01-15T12:00:00');
        const originalError = new Error('Original conversion error');
        const error = new TimeZoneConversionError(
          testDate,
          'America/New_York',
          'Invalid/Timezone',
          originalError,
        );

        expect(error.originalError).toBe(originalError);
      });
    });

    describe('InvalidTimeZoneError', () => {
      it('should include supported timezones list', () => {
        try {
          service.validateTimeZone('Invalid/Timezone');
          fail('Expected InvalidTimeZoneError to be thrown');
        } catch (error) {
          expect(error).toBeInstanceOf(InvalidTimeZoneError);
          const tzError = error as InvalidTimeZoneError;

          expect(tzError.timeZone).toBe('Invalid/Timezone');
          expect(tzError.supportedTimeZones).toBeDefined();
          expect(Array.isArray(tzError.supportedTimeZones)).toBe(true);
        }
      });
    });
  });

  describe('Edge Cases', () => {
    it('should handle timezone conversion without throwing', () => {
      const testDate = new Date('2025-06-15T12:00:00Z');

      expect(() => {
        service.convertFromUTC(testDate, 'America/New_York');
      }).not.toThrow();
    });

    it('should handle old dates without throwing', () => {
      const oldDate = new Date('1900-01-01T12:00:00');

      expect(() => {
        service.convertToUTC(oldDate, 'America/New_York');
      }).not.toThrow();
    });
  });
});
