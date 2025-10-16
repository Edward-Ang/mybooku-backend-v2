/**
 * Tests for booking grouping React hooks
 */

import { renderHook } from '@testing-library/react';
import { 
  useBookingGrouping, 
  useSortedBookings, 
  useFormattedHours,
  useFilteredBookingGrouping
} from '../use-booking-grouping';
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

describe('use-booking-grouping hooks', () => {
  describe('useBookingGrouping', () => {
    it('should group bookings correctly', () => {
      const bookings = [
        createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00')),
        createMockBooking('2', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00')),
        createMockBooking('3', new Date('2024-01-01T14:00:00'), new Date('2024-01-01T15:00:00'))
      ];

      const { result } = renderHook(() => useBookingGrouping(bookings));

      expect(result.current.groupedBookings).toHaveLength(2);
      expect(result.current.totalBookingCount).toBe(3);
      expect(result.current.hoursWithBookings).toEqual([9, 14]);
    });

    it('should provide helper functions', () => {
      const bookings = [
        createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00')),
        createMockBooking('2', new Date('2024-01-01T14:00:00'), new Date('2024-01-01T15:00:00'))
      ];

      const { result } = renderHook(() => useBookingGrouping(bookings));

      expect(result.current.hasBookingsForHour(9)).toBe(true);
      expect(result.current.hasBookingsForHour(10)).toBe(false);
      expect(result.current.getBookingsForHour(9)).toHaveLength(1);
      expect(result.current.getBookingsForHour(10)).toHaveLength(0);
    });

    it('should handle empty bookings array', () => {
      const { result } = renderHook(() => useBookingGrouping([]));

      expect(result.current.groupedBookings).toHaveLength(0);
      expect(result.current.totalBookingCount).toBe(0);
      expect(result.current.hoursWithBookings).toEqual([]);
    });

    it('should memoize results', () => {
      const bookings = [
        createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'))
      ];

      const { result, rerender } = renderHook(
        ({ bookings }) => useBookingGrouping(bookings),
        { initialProps: { bookings } }
      );

      const firstResult = result.current.groupedBookings;
      
      // Rerender with same bookings
      rerender({ bookings });
      
      // Should return the same reference (memoized)
      expect(result.current.groupedBookings).toBe(firstResult);
    });
  });

  describe('useSortedBookings', () => {
    it('should sort bookings chronologically', () => {
      const bookings = [
        createMockBooking('1', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00')),
        createMockBooking('2', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00')),
        createMockBooking('3', new Date('2024-01-01T09:45:00'), new Date('2024-01-01T10:45:00'))
      ];

      const { result } = renderHook(() => useSortedBookings(bookings));

      expect(result.current[0].id).toBe('2'); // 9:00 AM
      expect(result.current[1].id).toBe('1'); // 9:30 AM
      expect(result.current[2].id).toBe('3'); // 9:45 AM
    });

    it('should memoize sorted results', () => {
      const bookings = [
        createMockBooking('1', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00')),
        createMockBooking('2', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'))
      ];

      const { result, rerender } = renderHook(
        ({ bookings }) => useSortedBookings(bookings),
        { initialProps: { bookings } }
      );

      const firstResult = result.current;
      
      // Rerender with same bookings
      rerender({ bookings });
      
      // Should return the same reference (memoized)
      expect(result.current).toBe(firstResult);
    });
  });

  describe('useFormattedHours', () => {
    it('should format hours correctly', () => {
      const hours = [9, 14, 0, 12];

      const { result } = renderHook(() => useFormattedHours(hours));

      expect(result.current.get(9)).toBe('9:00 AM');
      expect(result.current.get(14)).toBe('2:00 PM');
      expect(result.current.get(0)).toBe('12:00 AM');
      expect(result.current.get(12)).toBe('12:00 PM');
    });

    it('should handle invalid hours', () => {
      const hours = [9, -1, 25, 14];

      const { result } = renderHook(() => useFormattedHours(hours));

      expect(result.current.get(9)).toBe('9:00 AM');
      expect(result.current.get(14)).toBe('2:00 PM');
      expect(result.current.has(-1)).toBe(false);
      expect(result.current.has(25)).toBe(false);
    });

    it('should memoize formatted hours', () => {
      const hours = [9, 14];

      const { result, rerender } = renderHook(
        ({ hours }) => useFormattedHours(hours),
        { initialProps: { hours } }
      );

      const firstResult = result.current;
      
      // Rerender with same hours
      rerender({ hours });
      
      // Should return the same reference (memoized)
      expect(result.current).toBe(firstResult);
    });
  });

  describe('useFilteredBookingGrouping', () => {
    it('should filter and group bookings', () => {
      const bookings = [
        createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00')),
        { ...createMockBooking('2', new Date('2024-01-01T09:30:00'), new Date('2024-01-01T10:30:00')), status: BookingStatus.PENDING },
        createMockBooking('3', new Date('2024-01-01T14:00:00'), new Date('2024-01-01T15:00:00'))
      ];

      // Filter only approved bookings
      const filterFn = (booking: BookingDisplay) => booking.status === BookingStatus.APPROVED;

      const { result } = renderHook(() => useFilteredBookingGrouping(bookings, filterFn));

      expect(result.current.totalBookingCount).toBe(2); // Only approved bookings
      expect(result.current.groupedBookings).toHaveLength(2); // 9 AM and 2 PM groups
    });

    it('should handle empty filter results', () => {
      const bookings = [
        createMockBooking('1', new Date('2024-01-01T09:00:00'), new Date('2024-01-01T10:00:00'))
      ];

      // Filter that returns no results
      const filterFn = (booking: BookingDisplay) => booking.status === BookingStatus.DECLINED;

      const { result } = renderHook(() => useFilteredBookingGrouping(bookings, filterFn));

      expect(result.current.totalBookingCount).toBe(0);
      expect(result.current.groupedBookings).toHaveLength(0);
    });
  });
});