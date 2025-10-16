/**
 * Booking grouping utilities for organizing bookings by date
 * Provides functions to group bookings by date and format date displays
 * consistent with the schedule page design patterns.
 */

import { BookingDisplay } from "@/components/booking/booking-card";

/**
 * Interface for daily booking group data structure
 * Matches the pattern used in schedule page's HourlySlotGroup
 */
export interface DailyBookingGroup {
  /** Display format for the date (e.g., "Today", "Tomorrow", "Mon, Dec 4") */
  date: string;
  /** Full date display for longer format (e.g., "Monday, December 4, 2023") */
  fullDate: string;
  /** ISO date string for sorting and comparison (YYYY-MM-DD) */
  dateValue: string;
  /** JavaScript Date object for the date */
  dateObject: Date;
  /** Array of bookings for this date, sorted chronologically */
  bookings: BookingDisplay[];
  /** Count of bookings on this date */
  count: number;
  /** Indicates if this is today's date */
  isToday: boolean;
  /** Indicates if this is tomorrow's date */
  isTomorrow: boolean;
  /** Indicates if this date is in the past */
  isPast: boolean;
}

/**
 * Groups bookings by date and returns sorted daily groups
 * @param bookings Array of booking displays to group
 * @returns Array of daily booking groups sorted by date
 */
export function groupBookingsByDateAscending(bookings: BookingDisplay[]): DailyBookingGroup[] {
  if (!bookings || bookings.length === 0) {
    return [];
  }

  // Create a map to group bookings by date
  const dateGroups = new Map<string, BookingDisplay[]>();

  bookings.forEach(booking => {
    const startTime = new Date(booking.startTime);
    const dateKey = getDateKey(startTime);

    if (!dateGroups.has(dateKey)) {
      dateGroups.set(dateKey, []);
    }
    dateGroups.get(dateKey)!.push(booking);
  });

  // Convert map to array of DailyBookingGroup objects
  const groups: DailyBookingGroup[] = Array.from(dateGroups.entries())
    .map(([dateValue, bookings]) => {
      const dateObject = new Date(dateValue + 'T00:00:00');
      return {
        date: formatDateDisplay(dateObject),
        fullDate: formatFullDateDisplay(dateObject),
        dateValue,
        dateObject,
        bookings: sortBookingsWithinDateAscending(bookings),
        count: bookings.length,
        isToday: isToday(dateObject),
        isTomorrow: isTomorrow(dateObject),
        isPast: isPast(dateObject)
      };
    })
    .sort((a, b) => a.dateValue.localeCompare(b.dateValue));

  return groups;
}

export function groupBookingsByDateDescending(bookings: BookingDisplay[]): DailyBookingGroup[] {
  if (!bookings || bookings.length === 0) {
    return [];
  }

  // Create a map to group bookings by date
  const dateGroups = new Map<string, BookingDisplay[]>();

  bookings.forEach(booking => {
    const startTime = new Date(booking.startTime);
    const dateKey = getDateKey(startTime);

    if (!dateGroups.has(dateKey)) {
      dateGroups.set(dateKey, []);
    }
    dateGroups.get(dateKey)!.push(booking);
  });

  // Convert map to array of DailyBookingGroup objects
  const groups: DailyBookingGroup[] = Array.from(dateGroups.entries())
    .map(([dateValue, bookings]) => {
      const dateObject = new Date(dateValue + 'T00:00:00');
      return {
        date: formatDateDisplay(dateObject),
        fullDate: formatFullDateDisplay(dateObject),
        dateValue,
        dateObject,
        bookings: sortBookingsWithinDateAscending(bookings),
        count: bookings.length,
        isToday: isToday(dateObject),
        isTomorrow: isTomorrow(dateObject),
        isPast: isPast(dateObject)
      };
    })
    .sort((a, b) => b.dateValue.localeCompare(a.dateValue));

  return groups;
}

/**
 * Extracts date key (YYYY-MM-DD) from a Date object in local timezone
 * @param date Date object to extract key from
 * @returns Date key string (YYYY-MM-DD)
 */
export function getDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats date for display with smart relative formatting
 * @param date Date object to format
 * @returns Formatted date string (e.g., "Today", "Tomorrow", "Mon, Dec 4")
 */
export function formatDateDisplay(date: Date): string {
  if (isToday(date)) {
    return "Today";
  }

  if (isTomorrow(date)) {
    return "Tomorrow";
  }

  if (isYesterday(date)) {
    return "Yesterday";
  }

  // For other dates, show day and abbreviated month/date
  const now = new Date();
  const currentYear = now.getFullYear();
  const dateYear = date.getFullYear();

  const options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  };

  // Include year if it's different from current year
  if (dateYear !== currentYear) {
    options.year = 'numeric';
  }

  return date.toLocaleDateString('en-US', options);
}

/**
 * Formats date for full display
 * @param date Date object to format
 * @returns Full formatted date string (e.g., "Monday, December 4, 2023")
 */
export function formatFullDateDisplay(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Sorts bookings within a date chronologically by start time
 * @param bookings Array of bookings to sort
 * @returns Sorted array of bookings
 */
export function sortBookingsWithinDateAscending(bookings: BookingDisplay[]): BookingDisplay[] {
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
 * Checks if a date is today in local timezone
 * @param date Date to check
 * @returns True if the date is today
 */
export function isToday(date: Date): boolean {
  const today = new Date();
  const localDate = new Date(date.getTime());
  return getDateKey(localDate) === getDateKey(today);
}

/**
 * Checks if a date is tomorrow in local timezone
 * @param date Date to check
 * @returns True if the date is tomorrow
 */
export function isTomorrow(date: Date): boolean {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const localDate = new Date(date.getTime());
  return getDateKey(localDate) === getDateKey(tomorrow);
}

/**
 * Checks if a date is yesterday in local timezone
 * @param date Date to check
 * @returns True if the date is yesterday
 */
export function isYesterday(date: Date): boolean {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const localDate = new Date(date.getTime());
  return getDateKey(localDate) === getDateKey(yesterday);
}

/**
 * Checks if a date is in the past (before today) in local timezone
 * @param date Date to check
 * @returns True if the date is before today
 */
export function isPast(date: Date): boolean {
  const today = new Date();
  const localDate = new Date(date.getTime());
  return localDate < new Date(getDateKey(today) + 'T00:00:00');
}

/**
 * Checks if a date is in the future (after today) in local timezone
 * @param date Date to check
 * @returns True if the date is after today
 */
export function isFuture(date: Date): boolean {
  const today = new Date();
  const localDate = new Date(date.getTime());
  return localDate > new Date(getDateKey(today) + 'T23:59:59');
}

/**
 * Gets the date portion from a Date object
 * @param date Date object to extract date from
 * @returns Date key string (YYYY-MM-DD)
 */
export function getDateFromDate(date: Date): string {
  return getDateKey(date);
}

/**
 * Checks if two bookings are on the same date
 * @param booking1 First booking to compare
 * @param booking2 Second booking to compare
 * @returns True if both bookings are on the same date
 */
export function areBookingsOnSameDate(booking1: BookingDisplay, booking2: BookingDisplay): boolean {
  const date1 = getDateKey(new Date(booking1.startTime));
  const date2 = getDateKey(new Date(booking2.startTime));
  return date1 === date2;
}

/**
 * Formats a date range for display
 * @param startDate Start date
 * @param endDate End date
 * @returns Formatted date range string
 */
export function formatDateRange(startDate: Date, endDate: Date): string {
  const startKey = getDateKey(startDate);
  const endKey = getDateKey(endDate);

  if (startKey === endKey) {
    return formatDateDisplay(startDate);
  }

  return `${formatDateDisplay(startDate)} - ${formatDateDisplay(endDate)}`;
}

/**
 * Gets bookings for a specific date
 * @param bookings Array of bookings to filter
 * @param date Date to filter by
 * @returns Array of bookings for the specified date
 */
export function getBookingsForDate(bookings: BookingDisplay[], date: Date): BookingDisplay[] {
  const targetDateKey = getDateKey(date);
  return bookings.filter(booking => {
    const bookingDateKey = getDateKey(new Date(booking.startTime));
    return bookingDateKey === targetDateKey;
  });
}