/**
 * Comprehensive Week Filtering Tests
 * Tests for week filtering functionality and edge cases
 */

import { WeekFilterService } from '@/lib/week-filter-service';
import { InAppNotification } from '@/types/notifications';

describe('WeekFilterService', () => {
  describe('getCurrentWeek', () => {
    it('should return current week range starting from Monday', () => {
      const weekRange = WeekFilterService.getCurrentWeek();
      
      expect(weekRange.startDate).toBeInstanceOf(Date);
      expect(weekRange.endDate).toBeInstanceOf(Date);
      expect(weekRange.startDate.getDay()).toBe(1); // Monday
      expect(weekRange.endDate.getDay()).toBe(0); // Sunday
      expect(weekRange.endDate.getTime()).toBeGreaterThan(weekRange.startDate.getTime());
    });

    it('should return consistent results when called multiple times', () => {
      const range1 = WeekFilterService.getCurrentWeek();
      const range2 = WeekFilterService.getCurrentWeek();
      
      expect(range1.startDate.getTime()).toBe(range2.startDate.getTime());
      expect(range1.endDate.getTime()).toBe(range2.endDate.getTime());
    });
  });

  describe('getWeekStart', () => {
    it('should return Monday for any day of the week', () => {
      // Test different days of the week
      const testCases = [
        { date: new Date('2024-01-15'), expected: 1 }, // Monday
        { date: new Date('2024-01-16'), expected: 1 }, // Tuesday
        { date: new Date('2024-01-17'), expected: 1 }, // Wednesday
        { date: new Date('2024-01-18'), expected: 1 }, // Thursday
        { date: new Date('2024-01-19'), expected: 1 }, // Friday
        { date: new Date('2024-01-20'), expected: 1 }, // Saturday
        { date: new Date('2024-01-21'), expected: 1 }, // Sunday
      ];

      testCases.forEach(({ date, expected }) => {
        const weekStart = WeekFilterService.getWeekStart(date);
        expect(weekStart.getDay()).toBe(expected);
      });
    });

    it('should handle Sunday correctly (previous Monday)', () => {
      const sunday = new Date('2024-01-21'); // Sunday
      const weekStart = WeekFilterService.getWeekStart(sunday);
      
      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekStart.getDate()).toBe(15); // Previous Monday (Jan 15)
    });

    it('should handle Monday correctly (same day)', () => {
      const monday = new Date('2024-01-15'); // Monday
      const weekStart = WeekFilterService.getWeekStart(monday);
      
      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekStart.getDate()).toBe(15); // Same Monday
    });

    it('should set time to start of day', () => {
      const date = new Date('2024-01-17 15:30:45'); // Wednesday afternoon
      const weekStart = WeekFilterService.getWeekStart(date);
      
      expect(weekStart.getHours()).toBe(0);
      expect(weekStart.getMinutes()).toBe(0);
      expect(weekStart.getSeconds()).toBe(0);
      expect(weekStart.getMilliseconds()).toBe(0);
    });
  });

  describe('getWeekEnd', () => {
    it('should return Sunday for any day of the week', () => {
      const testDates = [
        new Date('2024-01-15'), // Monday
        new Date('2024-01-17'), // Wednesday
        new Date('2024-01-19'), // Friday
        new Date('2024-01-21'), // Sunday
      ];

      testDates.forEach(date => {
        const weekEnd = WeekFilterService.getWeekEnd(date);
        expect(weekEnd.getDay()).toBe(0); // Sunday
      });
    });

    it('should set time to end of day', () => {
      const date = new Date('2024-01-17 10:30:45'); // Wednesday morning
      const weekEnd = WeekFilterService.getWeekEnd(date);
      
      expect(weekEnd.getHours()).toBe(23);
      expect(weekEnd.getMinutes()).toBe(59);
      expect(weekEnd.getSeconds()).toBe(59);
      expect(weekEnd.getMilliseconds()).toBe(999);
    });

    it('should handle cross-month boundaries', () => {
      const endOfMonth = new Date('2024-01-29'); // Monday at end of January
      const weekEnd = WeekFilterService.getWeekEnd(endOfMonth);
      
      expect(weekEnd.getDay()).toBe(0); // Sunday
      expect(weekEnd.getMonth()).toBe(1); // February (0-indexed)
      expect(weekEnd.getDate()).toBe(4); // February 4th
    });
  });

  describe('isTimestampInCurrentWeek', () => {
    beforeEach(() => {
      // Mock Date.now() to return a consistent timestamp for testing
      jest.spyOn(Date, 'now').mockReturnValue(new Date('2024-01-17 12:00:00').getTime()); // Wednesday
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should return true for timestamps in current week', () => {
      const currentWeekTimestamps = [
        new Date('2024-01-15 00:00:00').getTime(), // Monday start
        new Date('2024-01-17 12:00:00').getTime(), // Wednesday (current)
        new Date('2024-01-21 23:59:59').getTime(), // Sunday end
      ];

      currentWeekTimestamps.forEach(timestamp => {
        expect(WeekFilterService.isTimestampInCurrentWeek(timestamp)).toBe(true);
      });
    });

    it('should return false for timestamps outside current week', () => {
      const outsideWeekTimestamps = [
        new Date('2024-01-14 23:59:59').getTime(), // Previous Sunday
        new Date('2024-01-08 12:00:00').getTime(), // Previous week
        new Date('2024-01-22 00:00:01').getTime(), // Next Monday
        new Date('2024-01-24 12:00:00').getTime(), // Next week
      ];

      outsideWeekTimestamps.forEach(timestamp => {
        expect(WeekFilterService.isTimestampInCurrentWeek(timestamp)).toBe(false);
      });
    });

    it('should handle edge cases at week boundaries', () => {
      // Exactly at week start (Monday 00:00:00)
      const weekStart = new Date('2024-01-15 00:00:00').getTime();
      expect(WeekFilterService.isTimestampInCurrentWeek(weekStart)).toBe(true);

      // Exactly at week end (Sunday 23:59:59.999)
      const weekEnd = new Date('2024-01-21 23:59:59').getTime() + 999;
      expect(WeekFilterService.isTimestampInCurrentWeek(weekEnd)).toBe(true);

      // Just before week start
      const beforeWeekStart = new Date('2024-01-14 23:59:59').getTime();
      expect(WeekFilterService.isTimestampInCurrentWeek(beforeWeekStart)).toBe(false);

      // Just after week end
      const afterWeekEnd = new Date('2024-01-22 00:00:01').getTime();
      expect(WeekFilterService.isTimestampInCurrentWeek(afterWeekEnd)).toBe(false);
    });
  });

  describe('filterCurrentWeekNotifications', () => {
    beforeEach(() => {
      // Mock Date.now() to return a consistent timestamp for testing
      jest.spyOn(Date, 'now').mockReturnValue(new Date('2024-01-17 12:00:00').getTime()); // Wednesday
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('should filter notifications to current week only', () => {
      const notifications: InAppNotification[] = [
        {
          id: '1',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'This week - Monday',
          message: 'Monday notification',
          read: false,
          timestamp: new Date('2024-01-15 10:00:00').getTime(),
        },
        {
          id: '2',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'This week - Wednesday',
          message: 'Wednesday notification',
          read: false,
          timestamp: new Date('2024-01-17 14:00:00').getTime(),
        },
        {
          id: '3',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'This week - Sunday',
          message: 'Sunday notification',
          read: false,
          timestamp: new Date('2024-01-21 20:00:00').getTime(),
        },
        {
          id: '4',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'Last week',
          message: 'Last week notification',
          read: false,
          timestamp: new Date('2024-01-08 12:00:00').getTime(),
        },
        {
          id: '5',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'Next week',
          message: 'Next week notification',
          read: false,
          timestamp: new Date('2024-01-24 12:00:00').getTime(),
        },
      ];

      const filtered = WeekFilterService.filterCurrentWeekNotifications(notifications);

      expect(filtered).toHaveLength(3);
      expect(filtered.map(n => n.id)).toEqual(['1', '2', '3']);
      expect(filtered.every(n => n.title.startsWith('This week'))).toBe(true);
    });

    it('should return empty array when no notifications are in current week', () => {
      const notifications: InAppNotification[] = [
        {
          id: '1',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'Last week',
          message: 'Last week notification',
          read: false,
          timestamp: new Date('2024-01-08 12:00:00').getTime(),
        },
        {
          id: '2',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'Next week',
          message: 'Next week notification',
          read: false,
          timestamp: new Date('2024-01-24 12:00:00').getTime(),
        },
      ];

      const filtered = WeekFilterService.filterCurrentWeekNotifications(notifications);

      expect(filtered).toHaveLength(0);
    });

    it('should handle empty notification array', () => {
      const filtered = WeekFilterService.filterCurrentWeekNotifications([]);
      expect(filtered).toHaveLength(0);
    });

    it('should preserve notification order', () => {
      const notifications: InAppNotification[] = [
        {
          id: '3',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'Third',
          message: 'Third notification',
          read: false,
          timestamp: new Date('2024-01-21 20:00:00').getTime(),
        },
        {
          id: '1',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'First',
          message: 'First notification',
          read: false,
          timestamp: new Date('2024-01-15 10:00:00').getTime(),
        },
        {
          id: '2',
          businessId: 'business-1',
          userId: 'user-1',
          type: 'booking_reminder',
          title: 'Second',
          message: 'Second notification',
          read: false,
          timestamp: new Date('2024-01-17 14:00:00').getTime(),
        },
      ];

      const filtered = WeekFilterService.filterCurrentWeekNotifications(notifications);

      expect(filtered.map(n => n.id)).toEqual(['3', '1', '2']);
      expect(filtered.map(n => n.title)).toEqual(['Third', 'First', 'Second']);
    });
  });

  describe('getWeekRangeString', () => {
    it('should format week range as readable string', () => {
      const weekRange = {
        startDate: new Date('2024-01-15'),
        endDate: new Date('2024-01-21'),
      };

      const rangeString = WeekFilterService.getWeekRangeString(weekRange);
      
      expect(rangeString).toMatch(/Jan 15 - Jan 21, 2024/);
    });

    it('should handle cross-month ranges', () => {
      const weekRange = {
        startDate: new Date('2024-01-29'),
        endDate: new Date('2024-02-04'),
      };

      const rangeString = WeekFilterService.getWeekRangeString(weekRange);
      
      expect(rangeString).toMatch(/Jan 29 - Feb 4, 2024/);
    });

    it('should handle cross-year ranges', () => {
      const weekRange = {
        startDate: new Date('2023-12-25'),
        endDate: new Date('2024-01-01'),
      };

      const rangeString = WeekFilterService.getWeekRangeString(weekRange);
      
      expect(rangeString).toMatch(/Dec 25, 2023 - Jan 1, 2024/);
    });

    it('should handle same month ranges', () => {
      const weekRange = {
        startDate: new Date('2024-03-04'),
        endDate: new Date('2024-03-10'),
      };

      const rangeString = WeekFilterService.getWeekRangeString(weekRange);
      
      expect(rangeString).toMatch(/Mar 4 - Mar 10, 2024/);
    });
  });

  describe('Edge Cases and Error Handling', () => {
    it('should handle invalid dates gracefully', () => {
      const invalidDate = new Date('invalid');
      
      expect(() => WeekFilterService.getWeekStart(invalidDate)).not.toThrow();
      expect(() => WeekFilterService.getWeekEnd(invalidDate)).not.toThrow();
    });

    it('should handle very old dates', () => {
      const oldDate = new Date('1900-01-01');
      
      const weekStart = WeekFilterService.getWeekStart(oldDate);
      const weekEnd = WeekFilterService.getWeekEnd(oldDate);
      
      expect(weekStart).toBeInstanceOf(Date);
      expect(weekEnd).toBeInstanceOf(Date);
      expect(weekEnd.getTime()).toBeGreaterThan(weekStart.getTime());
    });

    it('should handle very future dates', () => {
      const futureDate = new Date('2100-12-31');
      
      const weekStart = WeekFilterService.getWeekStart(futureDate);
      const weekEnd = WeekFilterService.getWeekEnd(futureDate);
      
      expect(weekStart).toBeInstanceOf(Date);
      expect(weekEnd).toBeInstanceOf(Date);
      expect(weekEnd.getTime()).toBeGreaterThan(weekStart.getTime());
    });

    it('should handle leap year dates correctly', () => {
      const leapYearDate = new Date('2024-02-29'); // Leap year
      
      const weekStart = WeekFilterService.getWeekStart(leapYearDate);
      const weekEnd = WeekFilterService.getWeekEnd(leapYearDate);
      
      expect(weekStart).toBeInstanceOf(Date);
      expect(weekEnd).toBeInstanceOf(Date);
      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekEnd.getDay()).toBe(0); // Sunday
    });

    it('should handle daylight saving time transitions', () => {
      // Spring forward (March 10, 2024 in US)
      const springForward = new Date('2024-03-10 02:30:00');
      
      const weekStart = WeekFilterService.getWeekStart(springForward);
      const weekEnd = WeekFilterService.getWeekEnd(springForward);
      
      expect(weekStart).toBeInstanceOf(Date);
      expect(weekEnd).toBeInstanceOf(Date);
      expect(weekEnd.getTime()).toBeGreaterThan(weekStart.getTime());

      // Fall back (November 3, 2024 in US)
      const fallBack = new Date('2024-11-03 01:30:00');
      
      const weekStart2 = WeekFilterService.getWeekStart(fallBack);
      const weekEnd2 = WeekFilterService.getWeekEnd(fallBack);
      
      expect(weekStart2).toBeInstanceOf(Date);
      expect(weekEnd2).toBeInstanceOf(Date);
      expect(weekEnd2.getTime()).toBeGreaterThan(weekStart2.getTime());
    });
  });

  describe('Performance', () => {
    it('should handle large arrays of notifications efficiently', () => {
      // Create 10,000 notifications
      const notifications: InAppNotification[] = Array.from({ length: 10000 }, (_, i) => ({
        id: i.toString(),
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_reminder',
        title: `Notification ${i}`,
        message: `Message ${i}`,
        read: false,
        timestamp: Date.now() - (i * 60000), // Spread over time
      }));

      const startTime = performance.now();
      const filtered = WeekFilterService.filterCurrentWeekNotifications(notifications);
      const endTime = performance.now();

      // Should complete within reasonable time (less than 100ms)
      expect(endTime - startTime).toBeLessThan(100);
      expect(Array.isArray(filtered)).toBe(true);
    });

    it('should cache week calculations for repeated calls', () => {
      const date = new Date('2024-01-17');
      
      const startTime = performance.now();
      
      // Make multiple calls
      for (let i = 0; i < 1000; i++) {
        WeekFilterService.getWeekStart(date);
        WeekFilterService.getWeekEnd(date);
      }
      
      const endTime = performance.now();
      
      // Should complete quickly (less than 50ms for 1000 calls)
      expect(endTime - startTime).toBeLessThan(50);
    });
  });

  describe('Timezone Handling', () => {
    it('should work consistently across different timezones', () => {
      // This test would ideally run in different timezone environments
      // For now, we test that the functions work with the current timezone
      const date = new Date('2024-01-17 12:00:00');
      
      const weekStart = WeekFilterService.getWeekStart(date);
      const weekEnd = WeekFilterService.getWeekEnd(date);
      
      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekEnd.getDay()).toBe(0); // Sunday
      
      // Week should be 7 days long (accounting for DST)
      const weekLength = weekEnd.getTime() - weekStart.getTime();
      const expectedLength = 7 * 24 * 60 * 60 * 1000 - 1; // 7 days minus 1ms
      
      expect(Math.abs(weekLength - expectedLength)).toBeLessThan(2 * 60 * 60 * 1000); // Allow 2 hours difference for DST
    });
  });
});