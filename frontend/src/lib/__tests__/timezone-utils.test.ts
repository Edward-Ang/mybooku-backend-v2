/**
 * Tests for timezone utilities
 * Validates requirements 6.1, 6.2, 6.3, 2.1, 2.2
 */

import {
  detectUserTimeZone,
  formatTimeWithZone,
  formatTimeZoneAbbreviation,
  convertToDisplayTime,
  isValidTimeZone,
  getTimeZonesList,
  isDSTActive,
  formatDualTimeZone,
  isDSTTransitionTime,
  getCurrentTimeInTimeZone,
} from '../timezone-utils';

describe('detectUserTimeZone', () => {
  it('should detect user timezone using Intl API', () => {
    const result = detectUserTimeZone();
    expect(result.success).toBe(true);
    expect(typeof result.result).toBe('string');
    expect(result.result!.length).toBeGreaterThan(0);
  });

  it('should return a valid timezone identifier', () => {
    const result = detectUserTimeZone();
    expect(result.success).toBe(true);
    expect(isValidTimeZone(result.result!)).toBe(true);
  });
});

describe('formatTimeWithZone', () => {
  it('should format time with timezone information', () => {
    const date = new Date('2023-12-25T14:30:00Z');
    const result = formatTimeWithZone(date, 'America/New_York');
    
    expect(result.success).toBe(true);
    expect(typeof result.result).toBe('string');
    expect(result.result!.length).toBeGreaterThan(0);
  });

  it('should include timezone abbreviation in output', () => {
    const date = new Date('2023-12-25T14:30:00Z');
    const result = formatTimeWithZone(date, 'UTC');
    
    expect(result.success).toBe(true);
    expect(result.result).toContain('UTC');
  });

  it('should handle invalid timezones gracefully', () => {
    const date = new Date('2023-12-25T14:30:00Z');
    const result = formatTimeWithZone(date, 'Invalid/TimeZone');
    
    expect(result.success).toBe(true);
    expect(typeof result.result).toBe('string');
    expect(result.result!.length).toBeGreaterThan(0);
    expect(result.fallbackUsed).toBe(true);
  });
});

describe('formatTimeZoneAbbreviation', () => {
  it('should return timezone abbreviation', () => {
    const date = new Date('2023-12-25T14:30:00Z');
    const result = formatTimeZoneAbbreviation('UTC', date);
    
    expect(typeof result).toBe('string');
    expect(result.length).toBeGreaterThan(0);
  });

  it('should handle invalid timezones gracefully', () => {
    const result = formatTimeZoneAbbreviation('Invalid/TimeZone');
    expect(result).toBe('Invalid/TimeZone');
  });
});

describe('isValidTimeZone', () => {
  it('should return true for valid timezones', () => {
    expect(isValidTimeZone('America/New_York')).toBe(true);
    expect(isValidTimeZone('UTC')).toBe(true);
    expect(isValidTimeZone('Europe/London')).toBe(true);
    expect(isValidTimeZone('Asia/Tokyo')).toBe(true);
  });

  it('should return false for invalid timezones', () => {
    expect(isValidTimeZone('Invalid/TimeZone')).toBe(false);
    expect(isValidTimeZone('')).toBe(false);
    expect(isValidTimeZone('NotATimeZone')).toBe(false);
  });
});

describe('getTimeZonesList', () => {
  it('should return a list of timezone objects with required properties', () => {
    const result = getTimeZonesList();
    
    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);
    
    result.forEach(tz => {
      expect(tz).toHaveProperty('value');
      expect(tz).toHaveProperty('label');
      expect(tz).toHaveProperty('offset');
      expect(tz).toHaveProperty('offsetMinutes');
      expect(typeof tz.value).toBe('string');
      expect(typeof tz.label).toBe('string');
      expect(typeof tz.offset).toBe('string');
      expect(typeof tz.offsetMinutes).toBe('number');
    });
  });

  it('should include major timezones', () => {
    const result = getTimeZonesList();
    const values = result.map(tz => tz.value);
    
    expect(values).toContain('America/New_York');
    expect(values).toContain('Europe/London');
    expect(values).toContain('Asia/Tokyo');
    expect(values).toContain('UTC');
  });

  it('should sort timezones by offset then by label', () => {
    const result = getTimeZonesList();
    
    // Check that timezones are sorted by offset
    for (let i = 1; i < result.length; i++) {
      const prev = result[i - 1];
      const curr = result[i];
      
      if (prev.offsetMinutes !== curr.offsetMinutes) {
        expect(prev.offsetMinutes).toBeLessThanOrEqual(curr.offsetMinutes);
      } else {
        expect(prev.label.localeCompare(curr.label)).toBeLessThanOrEqual(0);
      }
    }
  });

  it('should have valid timezone identifiers', () => {
    const result = getTimeZonesList();
    
    result.forEach(tz => {
      expect(isValidTimeZone(tz.value)).toBe(true);
    });
  });
});

describe('isDSTActive', () => {
  it('should return boolean for DST status', () => {
    const summerDate = new Date('2023-06-15T12:00:00Z');
    const result = isDSTActive('America/New_York', summerDate);
    
    expect(typeof result).toBe('boolean');
  });

  it('should return false for UTC (no DST)', () => {
    const result = isDSTActive('UTC');
    expect(result).toBe(false);
  });

  it('should handle invalid timezones gracefully', () => {
    const result = isDSTActive('Invalid/TimeZone');
    expect(result).toBe(false);
  });
});

describe('formatDualTimeZone', () => {
  it('should return single timezone format when timezones are the same', () => {
    const date = new Date('2023-12-25T14:30:00Z');
    const result = formatDualTimeZone(date, 'UTC', 'UTC');
    
    expect(typeof result).toBe('string');
    expect(result).not.toContain('business time');
  });

  it('should return dual timezone format when timezones are different', () => {
    const date = new Date('2023-12-25T14:30:00Z');
    const result = formatDualTimeZone(date, 'America/New_York', 'Europe/London');
    
    expect(typeof result).toBe('string');
    expect(result).toContain('business time');
  });
});

describe('isDSTTransitionTime', () => {
  it('should return boolean for DST transition check', () => {
    const date = new Date('2023-03-12T07:00:00Z');
    const result = isDSTTransitionTime(date, 'America/New_York');
    
    expect(typeof result).toBe('boolean');
  });

  it('should handle invalid dates gracefully', () => {
    const date = new Date('invalid');
    const result = isDSTTransitionTime(date, 'America/New_York');
    
    expect(result).toBe(false);
  });
});

describe('getCurrentTimeInTimeZone', () => {
  it('should return a Date object', () => {
    const result = getCurrentTimeInTimeZone('America/New_York');
    
    expect(result).toBeInstanceOf(Date);
    expect(result.getTime()).toBeGreaterThan(0);
  });

  it('should handle invalid timezones gracefully', () => {
    const result = getCurrentTimeInTimeZone('Invalid/TimeZone');
    
    expect(result).toBeInstanceOf(Date);
  });
});

describe('convertToDisplayTime', () => {
  it('should return a Date object', () => {
    const utcDate = new Date('2023-12-25T14:30:00Z');
    const result = convertToDisplayTime(utcDate, 'America/New_York');
    
    expect(result).toBeInstanceOf(Date);
  });

  it('should handle invalid timezones gracefully', () => {
    const utcDate = new Date('2023-12-25T14:30:00Z');
    const result = convertToDisplayTime(utcDate, 'Invalid/TimeZone');
    
    expect(result).toBeInstanceOf(Date);
  });

  it('should return different time for different timezones', () => {
    const utcDate = new Date('2023-12-25T14:30:00Z');
    const utcResult = convertToDisplayTime(utcDate, 'UTC');
    const nyResult = convertToDisplayTime(utcDate, 'America/New_York');
    
    expect(utcResult.success).toBe(true);
    expect(nyResult.success).toBe(true);
    
    // The times should be different (unless it's a very specific edge case)
    expect(utcResult.result!.getTime()).not.toBe(nyResult.result!.getTime());
  });
});