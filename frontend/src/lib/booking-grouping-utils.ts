/**
 * Booking grouping utilities for organizing bookings by time slots
 * Provides functions to group bookings by hour and format time displays
 * consistent with the schedule page design patterns.
 */

import { BookingDisplay } from "@/components/booking/booking-card";

/**
 * Interface for hourly booking group data structure
 * Matches the pattern used in schedule page's HourlySlotGroup
 */
export interface HourlyBookingGroup {
  /** Display format for the hour (e.g., "9:00 AM", "2:00 PM") */
  hour: string;
  /** Numeric value for sorting (0-23) */
  hourValue: number;
  /** Array of bookings for this hour, sorted chronologically */
  bookings: BookingDisplay[];
  /** Count of bookings in this hour */
  count: number;
}

/**
 * Groups bookings by hour and returns sorted hourly groups
 * @param bookings Array of booking displays to group
 * @returns Array of hourly booking groups sorted by time
 */
export function groupBookingsByHour(bookings: BookingDisplay[]): HourlyBookingGroup[] {
  if (!bookings || bookings.length === 0) {
    return [];
  }

  // Create a map to group bookings by hour
  const hourGroups = new Map<number, BookingDisplay[]>();
  
  bookings.forEach(booking => {
    const startTime = new Date(booking.startTime);
    const hour = startTime.getHours();
    
    if (!hourGroups.has(hour)) {
      hourGroups.set(hour, []);
    }
    hourGroups.get(hour)!.push(booking);
  });
  
  // Convert map to array of HourlyBookingGroup objects
  const groups: HourlyBookingGroup[] = Array.from(hourGroups.entries())
    .map(([hourValue, bookings]) => ({
      hour: formatHourDisplay(hourValue),
      hourValue,
      bookings: sortBookingsWithinHour(bookings),
      count: bookings.length
    }))
    .sort((a, b) => a.hourValue - b.hourValue);
  
  return groups;
}

/**
 * Formats hour value (0-23) into display format consistent with schedule page
 * @param hour Hour value (0-23)
 * @returns Formatted hour string (e.g., "9:00 AM", "2:00 PM")
 */
export function formatHourDisplay(hour: number): string {
  if (hour < 0 || hour > 23) {
    throw new Error(`Invalid hour value: ${hour}. Must be between 0 and 23.`);
  }
  
  // Create a date object with the specified hour
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  
  // Format using toLocaleTimeString for consistent formatting
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Sorts bookings within an hour chronologically by start time
 * @param bookings Array of bookings to sort
 * @returns Sorted array of bookings
 */
export function sortBookingsWithinHour(bookings: BookingDisplay[]): BookingDisplay[] {
  if (!bookings || bookings.length === 0) {
    return [];
  }
  
  return [...bookings].sort((a, b) => {
    const timeA = new Date(a.startTime).getTime();
    const timeB = new Date(b.startTime).getTime();
    return timeA - timeB;
  });
}

/**
 * Formats a time range for display (used in booking cards)
 * @param startTime Start time of the booking
 * @param endTime End time of the booking
 * @returns Formatted time range string (e.g., "9:00 AM - 10:00 AM")
 */
export function formatTimeRange(startTime: Date, endTime: Date): string {
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };
  
  return `${formatTime(startTime)} - ${formatTime(endTime)}`;
}

/**
 * Extracts the time portion from a Date object for display
 * @param date Date object to format
 * @returns Formatted time string (e.g., "9:30 AM")
 */
export function formatTimeOnly(date: Date): string {
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Gets the hour value from a Date object
 * @param date Date object to extract hour from
 * @returns Hour value (0-23)
 */
export function getHourFromDate(date: Date): number {
  return date.getHours();
}

/**
 * Checks if two bookings are in the same hour
 * @param booking1 First booking to compare
 * @param booking2 Second booking to compare
 * @returns True if both bookings are in the same hour
 */
export function areBookingsInSameHour(booking1: BookingDisplay, booking2: BookingDisplay): boolean {
  const hour1 = getHourFromDate(new Date(booking1.startTime));
  const hour2 = getHourFromDate(new Date(booking2.startTime));
  return hour1 === hour2;
}