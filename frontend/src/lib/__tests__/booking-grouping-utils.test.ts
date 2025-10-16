/**
 * Tests for booking grouping utilities
 */

import { 
  groupBookingsByHour, 
  formatHourDisplay, 
  sortBookingsWithinHour,
  formatTimeRange,
  formatTimeOnly,
  getHourFromDate,
  areBookingsInSameHour,
  HourlyBookingGroup
} from '../booking-grouping-utils';
import { BookingDisplay, BookingStatus, PaymentStatus } from '@/components/booking/booking-card';

// Mock booking data for testing
const createMockBooking = (
  id: string,
  startTime: Date,
  endTime: Date,
  customerName: string = 'Test Customer'
): BookingDisplay => ({
  id,
  customerName,
  customerEmail: 'test@example.com',
  customerPhone: '+1234567890',
  serviceName: 'Test Service',
  startTime,
  endTime,
  status: BookingStatus.APPROVED,
  paymentStatus: PaymentStatus.PAID,
  createdAt: new Date(),
  formattedTimeRange: '',
  isUpcoming: true,
  isPast: false,
  isToday: true
});

describe('booking-grouping-utils', () => {
  describe('formatHourDisplay', () => {
    it('should format morning hours correctly', () => {
      expect(formatHourDisplay(9)).toBe('9:00 AM');
      expect(formatHourDisplay(0)).toBe('12:00 AM');
    });

    it('should format afternoon hours correctly', () => {
      expect(formatHourDisplay(13)).toBe('1:00 PM');
      expect(formatHourDisplay(15)).toBe('3:00 PM');
    });

    it('should format noon and midnight correctly', () => {
      expect(formatHourDisplay(12)).toBe('12:00 PM');
      expect(formatHourDisplay(0)).toBe('12:00 AM');
    });

    it('should throw error for invalid hours', () => {
      expect(() => formatHourDisplay(-1)).toThrow();
      expect(() => formatHourDisplay(24)).toThrow();
    });
  });

  describe('sortBookingsWithinHour', () => {
    it('should sort bookings chronologically', () => {
      const booking1 = createMockBooking('1', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00'));
      const booking2 = createMockBooking('2', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'));
      const booking3 = createMockBooking('3', new Date('2024-01-01T09:45:00'), new Date('2024-01-01T10:45:00'));

      const sorted = sortBookingsWithinHour([booking1, booking2, booking3]);
      
      expect(sorted[0].id).toBe('2'); // 9:00 AM
      expect(sorted[1].id).toBe('1'); // 9:30 AM
      expect(sorted[2].id).toBe('3'); // 9:45 AM
    });

    it('should handle empty array', () => {
      expect(sortBookingsWithinHour([])).toEqual([]);
    });

    it('should handle single booking', () => {
      const booking = createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'));
      const sorted = sortBookingsWithinHour([booking]);
      expect(sorted).toEqual([booking]);
    });
  });

  describe('groupBookingsByHour', () => {
    it('should group bookings by hour correctly', () => {
      const booking1 = createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'));
      const booking2 = createMockBooking('2', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00'));
      const booking3 = createMockBooking('3', new Date('2024-01-01T14:00:00'), new Date('2024-01-01T15:00:00'));

      const groups = groupBookingsByHour([booking1, booking2, booking3]);
      
      expect(groups).toHaveLength(2);
      expect(groups[0].hour).toBe('9:00 AM');
      expect(groups[0].hourValue).toBe(9);
      expect(groups[0].count).toBe(2);
      expect(groups[0].bookings).toHaveLength(2);
      
      expect(groups[1].hour).toBe('2:00 PM');
      expect(groups[1].hourValue).toBe(14);
      expect(groups[1].count).toBe(1);
      expect(groups[1].bookings).toHaveLength(1);
    });

    it('should sort groups by hour value', () => {
      const booking1 = createMockBooking('1', new Date('2024-01-01T15:00:00'), new Date('2024-01-01T16:00:00'));
      const booking2 = createMockBooking('2', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'));
      const booking3 = createMockBooking('3', new Date('2024-01-01T12:00:00'), new Date('2024-01-01T13:00:00'));

      const groups = groupBookingsByHour([booking1, booking2, booking3]);
      
      expect(groups[0].hourValue).toBe(9);
      expect(groups[1].hourValue).toBe(12);
      expect(groups[2].hourValue).toBe(15);
    });

    it('should handle empty array', () => {
      expect(groupBookingsByHour([])).toEqual([]);
    });

    it('should sort bookings within each hour', () => {
      const booking1 = createMockBooking('1', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00'));
      const booking2 = createMockBooking('2', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'));

      const groups = groupBookingsByHour([booking1, booking2]);
      
      expect(groups[0].bookings[0].id).toBe('2'); // Earlier time should come first
      expect(groups[0].bookings[1].id).toBe('1');
    });
  });

  describe('formatTimeRange', () => {
    it('should format time range correctly', () => {
      const start = new Date('2024-01-01T09:00:00');
      const end = new Date('2024-01-01T10:30:00');
      
      expect(formatTimeRange(start, end)).toBe('9:00 AM - 10:30 AM');
    });

    it('should handle PM times', () => {
      const start = new Date('2024-01-01T14:15:00');
      const end = new Date('2024-01-01T15:45:00');
      
      expect(formatTimeRange(start, end)).toBe('2:15 PM - 3:45 PM');
    });
  });

  describe('formatTimeOnly', () => {
    it('should format time correctly', () => {
      const time = new Date('2024-01-01T09:30:00');
      expect(formatTimeOnly(time)).toBe('9:30 AM');
    });

    it('should handle PM times', () => {
      const time = new Date('2024-01-01T15:45:00');
      expect(formatTimeOnly(time)).toBe('3:45 PM');
    });
  });

  describe('getHourFromDate', () => {
    it('should extract hour correctly', () => {
      const date = new Date('2024-01-01T15:30:00');
      expect(getHourFromDate(date)).toBe(15);
    });

    it('should handle midnight', () => {
      const date = new Date('2024-01-01T00:30:00');
      expect(getHourFromDate(date)).toBe(0);
    });
  });

  describe('areBookingsInSameHour', () => {
    it('should return true for bookings in same hour', () => {
      const booking1 = createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'));
      const booking2 = createMockBooking('2', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00'));
      
      expect(areBookingsInSameHour(booking1, booking2)).toBe(true);
    });

    it('should return false for bookings in different hours', () => {
      const booking1 = createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'));
      const booking2 = createMockBooking('2', new Date('2024-01-01T10:00:00'), new Date('2024-01-01T11:00:00'));
      
      expect(areBookingsInSameHour(booking1, booking2)).toBe(false);
    });
  });
});