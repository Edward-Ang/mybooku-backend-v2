/**
 * React hooks for booking grouping with memoization and performance optimizations
 * Provides memoized grouping operations and performance monitoring
 */

import { useMemo, useCallback } from 'react';
import { BookingDisplay } from '@/components/booking/booking-card';
import { 
  HourlyBookingGroup, 
  groupBookingsByHour, 
  sortBookingsWithinHour,
  formatHourDisplay 
} from '@/lib/booking-grouping-utils';

/**
 * Performance monitoring interface for grouping operations
 */
interface GroupingPerformanceMetrics {
  /** Time taken for grouping operation in milliseconds */
  groupingTime: number;
  /** Number of bookings processed */
  bookingCount: number;
  /** Number of groups created */
  groupCount: number;
  /** Timestamp of the operation */
  timestamp: number;
}

/**
 * Hook for memoized booking grouping by hour
 * Provides performance-optimized grouping with automatic memoization
 * 
 * @param bookings Array of bookings to group
 * @param enablePerformanceMonitoring Whether to track performance metrics
 * @returns Object containing grouped bookings and performance metrics
 */
export function useBookingGrouping(
  bookings: BookingDisplay[],
  enablePerformanceMonitoring: boolean = false
) {
  // Memoized grouping operation with performance monitoring
  const { groupedBookings, performanceMetrics } = useMemo(() => {
    const startTime = enablePerformanceMonitoring ? performance.now() : 0;
    
    // Perform the grouping operation
    const groups = groupBookingsByHour(bookings);
    
    const endTime = enablePerformanceMonitoring ? performance.now() : 0;
    
    // Calculate performance metrics if monitoring is enabled
    const metrics: GroupingPerformanceMetrics | null = enablePerformanceMonitoring ? {
      groupingTime: endTime - startTime,
      bookingCount: bookings.length,
      groupCount: groups.length,
      timestamp: Date.now()
    } : null;
    
    // Log performance metrics in development
    if (enablePerformanceMonitoring && process.env.NODE_ENV === 'development') {
      console.log('Booking Grouping Performance:', {
        groupingTime: `${metrics!.groupingTime.toFixed(2)}ms`,
        bookingCount: metrics!.bookingCount,
        groupCount: metrics!.groupCount,
        avgTimePerBooking: bookings.length > 0 ? `${(metrics!.groupingTime / bookings.length).toFixed(2)}ms` : '0ms'
      });
    }
    
    return {
      groupedBookings: groups,
      performanceMetrics: metrics
    };
  }, [bookings, enablePerformanceMonitoring]);
  
  // Memoized function to get bookings for a specific hour
  const getBookingsForHour = useCallback((hour: number): BookingDisplay[] => {
    const group = groupedBookings.find(g => g.hourValue === hour);
    return group ? group.bookings : [];
  }, [groupedBookings]);
  
  // Memoized function to check if an hour has bookings
  const hasBookingsForHour = useCallback((hour: number): boolean => {
    return groupedBookings.some(g => g.hourValue === hour && g.count > 0);
  }, [groupedBookings]);
  
  // Memoized function to get total booking count
  const totalBookingCount = useMemo(() => {
    return groupedBookings.reduce((total, group) => total + group.count, 0);
  }, [groupedBookings]);
  
  // Memoized function to get hours with bookings
  const hoursWithBookings = useMemo(() => {
    return groupedBookings.map(group => group.hourValue).sort((a, b) => a - b);
  }, [groupedBookings]);
  
  return {
    /** Array of hourly booking groups, sorted by time */
    groupedBookings,
    /** Performance metrics (null if monitoring disabled) */
    performanceMetrics,
    /** Get bookings for a specific hour */
    getBookingsForHour,
    /** Check if an hour has bookings */
    hasBookingsForHour,
    /** Total count of all bookings */
    totalBookingCount,
    /** Array of hours that have bookings */
    hoursWithBookings
  };
}

/**
 * Hook for memoized sorting of bookings within an hour
 * Optimizes sorting operations with automatic memoization
 * 
 * @param bookings Array of bookings to sort
 * @returns Sorted array of bookings
 */
export function useSortedBookings(bookings: BookingDisplay[]): BookingDisplay[] {
  return useMemo(() => {
    return sortBookingsWithinHour(bookings);
  }, [bookings]);
}

/**
 * Hook for memoized hour formatting
 * Caches formatted hour strings to avoid repeated formatting operations
 * 
 * @param hours Array of hour values to format
 * @returns Map of hour values to formatted strings
 */
export function useFormattedHours(hours: number[]): Map<number, string> {
  return useMemo(() => {
    const formattedMap = new Map<number, string>();
    
    hours.forEach(hour => {
      if (hour >= 0 && hour <= 23) {
        formattedMap.set(hour, formatHourDisplay(hour));
      }
    });
    
    return formattedMap;
  }, [hours]);
}

/**
 * Hook for efficient booking filtering and grouping
 * Combines filtering and grouping operations with memoization
 * 
 * @param bookings Array of all bookings
 * @param filterFn Function to filter bookings
 * @param enablePerformanceMonitoring Whether to track performance metrics
 * @returns Filtered and grouped bookings with performance metrics
 */
export function useFilteredBookingGrouping(
  bookings: BookingDisplay[],
  filterFn: (booking: BookingDisplay) => boolean,
  enablePerformanceMonitoring: boolean = false
) {
  // Memoized filtering operation
  const filteredBookings = useMemo(() => {
    return bookings.filter(filterFn);
  }, [bookings, filterFn]);
  
  // Use the main grouping hook with filtered bookings
  return useBookingGrouping(filteredBookings, enablePerformanceMonitoring);
}

/**
 * Hook for performance monitoring of booking operations
 * Tracks and reports performance metrics for booking-related operations
 * 
 * @param operationName Name of the operation being monitored
 * @returns Function to measure operation performance
 */
export function useBookingPerformanceMonitor(operationName: string) {
  return useCallback((operation: () => void) => {
    if (process.env.NODE_ENV !== 'development') {
      operation();
      return;
    }
    
    const startTime = performance.now();
    operation();
    const endTime = performance.now();
    
    console.log(`${operationName} Performance:`, {
      duration: `${(endTime - startTime).toFixed(2)}ms`,
      timestamp: new Date().toISOString()
    });
  }, [operationName]);
}