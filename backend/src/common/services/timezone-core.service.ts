import { Injectable } from '@nestjs/common';
import { fromZonedTime, toZonedTime, formatInTimeZone } from 'date-fns-tz';

/**
 * Custom error classes for timezone-related exceptions
 */
export class InvalidTimeZoneError extends Error {
  public readonly timeZone: string;
  public readonly supportedTimeZones?: string[];

  constructor(timeZone: string, supportedTimeZones?: string[]) {
    super(`Invalid time zone: ${timeZone}`);
    this.name = 'InvalidTimeZoneError';
    this.timeZone = timeZone;
    this.supportedTimeZones = supportedTimeZones;
  }
}

export class DSTTransitionError extends Error {
  public readonly date: Date;
  public readonly timeZone: string;
  public readonly transitionType: 'spring-forward' | 'fall-back' | 'unknown';
  public readonly suggestedAlternatives?: Date[];

  constructor(
    date: Date,
    timeZone: string,
    transitionType: 'spring-forward' | 'fall-back' | 'unknown' = 'unknown',
    suggestedAlternatives?: Date[],
  ) {
    const typeDescription = {
      'spring-forward': 'Time does not exist due to clocks springing forward',
      'fall-back': 'Ambiguous time due to clocks falling back',
      unknown: 'Ambiguous time during DST transition',
    };

    super(
      `${typeDescription[transitionType]}: ${date.toISOString()} in ${timeZone}`,
    );
    this.name = 'DSTTransitionError';
    this.date = date;
    this.timeZone = timeZone;
    this.transitionType = transitionType;
    this.suggestedAlternatives = suggestedAlternatives;
  }
}

export class TimeZoneConversionError extends Error {
  public readonly sourceDate: Date;
  public readonly sourceTimeZone: string;
  public readonly targetTimeZone: string;
  public readonly originalError?: Error;

  constructor(
    sourceDate: Date,
    sourceTimeZone: string,
    targetTimeZone: string,
    originalError?: Error,
  ) {
    super(
      `Failed to convert time from ${sourceTimeZone} to ${targetTimeZone}: ${sourceDate.toISOString()}`,
    );
    this.name = 'TimeZoneConversionError';
    this.sourceDate = sourceDate;
    this.sourceTimeZone = sourceTimeZone;
    this.targetTimeZone = targetTimeZone;
    this.originalError = originalError;
  }
}

/**
 * Core timezone service for handling timezone conversions and validations
 */
@Injectable()
export class TimeZoneCoreService {
  private readonly supportedTimeZones: string[] = [
    'UTC',
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Toronto',
    'America/Vancouver',
    'Europe/London',
    'Europe/Paris',
    'Europe/Berlin',
    'Europe/Rome',
    'Europe/Madrid',
    'Asia/Tokyo',
    'Asia/Shanghai',
    'Asia/Kolkata',
    'Asia/Singapore',
    'Asia/Kuala_Lumpur',
    'Asia/Bangkok',
    'Asia/Jakarta',
    'Asia/Manila',
    'Asia/Ho_Chi_Minh',
    'Asia/Seoul',
    'Australia/Sydney',
    'Australia/Melbourne',
    'Pacific/Auckland',
  ];

  /**
   * Convert a local datetime to UTC
   * @param dateTime - The local datetime
   * @param fromTimeZone - The source timezone
   * @returns UTC datetime
   */
  convertToUTC(dateTime: Date, fromTimeZone: string): Date {
    this.validateTimeZone(fromTimeZone);

    try {
      // Check for DST transition issues before conversion
      if (this.isDSTTransition(dateTime, fromTimeZone)) {
        const transitionType = this.getDSTTransitionType(
          dateTime,
          fromTimeZone,
        );
        if (transitionType === 'spring-forward') {
          throw new DSTTransitionError(dateTime, fromTimeZone, transitionType);
        }
      }

      return fromZonedTime(dateTime, fromTimeZone);
    } catch (error) {
      if (error instanceof DSTTransitionError) {
        throw error;
      }
      throw new TimeZoneConversionError(
        dateTime,
        fromTimeZone,
        'UTC',
        error as Error,
      );
    }
  }

  /**
   * Convert UTC datetime to a specific timezone
   * @param utcDateTime - The UTC datetime
   * @param toTimeZone - The target timezone
   * @returns Local datetime in target timezone
   */
  convertFromUTC(utcDateTime: Date, toTimeZone: string): Date {
    this.validateTimeZone(toTimeZone);

    try {
      return toZonedTime(utcDateTime, toTimeZone);
    } catch (error) {
      throw new TimeZoneConversionError(
        utcDateTime,
        'UTC',
        toTimeZone,
        error as Error,
      );
    }
  }

  /**
   * Check if a date falls during a DST transition
   * @param date - The date to check
   * @param timeZone - The timezone to check in
   * @returns True if date is during DST transition
   */
  isDSTTransition(date: Date, timeZone: string): boolean {
    this.validateTimeZone(timeZone);

    try {
      // Check if the time exists by converting back and forth
      const utcTime = this.convertToUTC(date, timeZone);
      const backToLocal = this.convertFromUTC(utcTime, timeZone);

      // If the times don't match, it's likely a DST transition
      return Math.abs(date.getTime() - backToLocal.getTime()) > 60000; // 1 minute tolerance
    } catch (error) {
      return false;
    }
  }

  /**
   * Get DST transition dates for a given year and timezone
   * @param timeZone - The timezone to check
   * @param year - The year to check (defaults to current year)
   * @returns Object with spring and fall transition dates
   */
  getDSTTransitionDates(
    timeZone: string,
    year: number = new Date().getFullYear(),
  ): {
    spring?: Date;
    fall?: Date;
  } {
    this.validateTimeZone(timeZone);

    // UTC and some timezones don't observe DST
    if (timeZone === 'UTC' || !this.observesDST(timeZone)) {
      return {};
    }

    const transitions: { spring?: Date; fall?: Date } = {};

    // Check for spring transition (usually March in Northern Hemisphere)
    const springCandidate = this.findDSTTransition(timeZone, year, 'spring');
    if (springCandidate) {
      transitions.spring = springCandidate;
    }

    // Check for fall transition (usually October/November in Northern Hemisphere)
    const fallCandidate = this.findDSTTransition(timeZone, year, 'fall');
    if (fallCandidate) {
      transitions.fall = fallCandidate;
    }

    return transitions;
  }

  /**
   * Check if a timezone observes DST
   * @param timeZone - The timezone to check
   * @returns True if timezone observes DST
   */
  observesDST(timeZone: string): boolean {
    this.validateTimeZone(timeZone);

    // UTC never observes DST
    if (timeZone === 'UTC') {
      return false;
    }

    try {
      // Check if offset changes between summer and winter
      const winterDate = new Date(2025, 0, 15); // January 15
      const summerDate = new Date(2025, 6, 15); // July 15

      const winterOffset = this.getTimeZoneOffset(timeZone, winterDate);
      const summerOffset = this.getTimeZoneOffset(timeZone, summerDate);

      return winterOffset !== summerOffset;
    } catch (error) {
      return false;
    }
  }

  /**
   * Handle ambiguous times during DST transitions
   * @param date - The potentially ambiguous date
   * @param timeZone - The timezone
   * @param preference - How to handle ambiguity ('earlier' or 'later')
   * @returns Resolved date or throws DSTTransitionError
   */
  handleAmbiguousTime(
    date: Date,
    timeZone: string,
    preference: 'earlier' | 'later' = 'earlier',
  ): Date {
    this.validateTimeZone(timeZone);

    if (!this.isDSTTransition(date, timeZone)) {
      return date;
    }

    const transitionType = this.getDSTTransitionType(date, timeZone);

    if (transitionType === 'spring-forward') {
      // Time doesn't exist (gap) - throw error
      throw new DSTTransitionError(date, timeZone);
    } else if (transitionType === 'fall-back') {
      // Time exists twice (overlap) - resolve based on preference
      return this.resolveOverlappingTime(date, timeZone, preference);
    }

    return date;
  }

  /**
   * Get the type of DST transition for a given date
   * @param date - The date to check
   * @param timeZone - The timezone
   * @returns Type of transition or null if not a transition
   */
  getDSTTransitionType(
    date: Date,
    timeZone: string,
  ): 'spring-forward' | 'fall-back' | null {
    this.validateTimeZone(timeZone);

    if (!this.isDSTTransition(date, timeZone)) {
      return null;
    }

    try {
      // Check the hour before and after to determine transition type
      const hourBefore = new Date(date.getTime() - 60 * 60 * 1000);
      const hourAfter = new Date(date.getTime() + 60 * 60 * 1000);

      const offsetBefore = this.getTimeZoneOffset(timeZone, hourBefore);
      const offsetAfter = this.getTimeZoneOffset(timeZone, hourAfter);

      if (offsetBefore < offsetAfter) {
        return 'spring-forward'; // Clock jumps forward (gap)
      } else if (offsetBefore > offsetAfter) {
        return 'fall-back'; // Clock falls back (overlap)
      }
    } catch (error) {
      // If we can't determine, assume it's a gap
      return 'spring-forward';
    }

    return null;
  }

  /**
   * Find DST transition date for a given season
   * @private
   */
  private findDSTTransition(
    timeZone: string,
    year: number,
    season: 'spring' | 'fall',
  ): Date | null {
    // Define search ranges based on common DST patterns
    const searchRanges = {
      spring: { start: new Date(year, 2, 1), end: new Date(year, 4, 31) }, // March-May
      fall: { start: new Date(year, 9, 1), end: new Date(year, 11, 31) }, // October-December
    };

    const range = searchRanges[season];
    const currentDate = new Date(range.start);

    try {
      while (currentDate <= range.end) {
        // Check each day for offset changes
        const today = new Date(currentDate);
        const tomorrow = new Date(currentDate.getTime() + 24 * 60 * 60 * 1000);

        const todayOffset = this.getTimeZoneOffset(timeZone, today);
        const tomorrowOffset = this.getTimeZoneOffset(timeZone, tomorrow);

        if (todayOffset !== tomorrowOffset) {
          // Found a transition, now find the exact hour
          return this.findExactTransitionTime(timeZone, today);
        }

        currentDate.setDate(currentDate.getDate() + 1);
      }
    } catch (error) {
      // If we encounter errors during search, return null
      return null;
    }

    return null;
  }

  /**
   * Find the exact hour of DST transition
   * @private
   */
  private findExactTransitionTime(
    timeZone: string,
    transitionDate: Date,
  ): Date {
    const baseDate = new Date(transitionDate);
    baseDate.setHours(0, 0, 0, 0);

    try {
      for (let hour = 0; hour < 24; hour++) {
        const testDate = new Date(baseDate);
        testDate.setHours(hour);

        if (this.isDSTTransition(testDate, timeZone)) {
          return testDate;
        }
      }
    } catch (error) {
      // If we can't find exact time, return the date
      return transitionDate;
    }

    return transitionDate;
  }

  /**
   * Resolve overlapping time during fall-back transition
   * @private
   */
  private resolveOverlappingTime(
    date: Date,
    timeZone: string,
    preference: 'earlier' | 'later',
  ): Date {
    try {
      // For overlapping times, we need to be explicit about which occurrence we want
      // This is a simplified approach - in practice, you might need more sophisticated logic
      const utcTime = this.convertToUTC(date, timeZone);

      if (preference === 'later') {
        // Add an hour to get the later occurrence
        return new Date(utcTime.getTime() + 60 * 60 * 1000);
      }

      return utcTime;
    } catch (error) {
      throw new DSTTransitionError(date, timeZone);
    }
  }

  /**
   * Validate if a timezone string is supported
   * @param timeZone - The timezone string to validate
   * @returns True if timezone is valid
   */
  validateTimeZone(timeZone: string): boolean {
    if (!timeZone) {
      throw new InvalidTimeZoneError(
        'Timezone cannot be empty',
        this.supportedTimeZones,
      );
    }

    // Check if it's in our supported list
    if (this.supportedTimeZones.includes(timeZone)) {
      return true;
    }

    // Try to validate using Intl API
    try {
      Intl.DateTimeFormat(undefined, { timeZone });
      return true;
    } catch (error) {
      throw new InvalidTimeZoneError(timeZone, this.supportedTimeZones);
    }
  }

  /**
   * Get list of supported timezones
   * @returns Array of supported timezone strings
   */
  getSupportedTimeZones(): string[] {
    return [...this.supportedTimeZones];
  }

  /**
   * Get timezone offset in minutes for a specific timezone and date
   * @param timeZone - The timezone
   * @param date - The date (optional, defaults to now)
   * @returns Offset in minutes
   */
  getTimeZoneOffset(timeZone: string, date: Date = new Date()): number {
    this.validateTimeZone(timeZone);

    try {
      const utcDate = new Date(
        date.toLocaleString('en-US', { timeZone: 'UTC' }),
      );
      const tzDate = new Date(date.toLocaleString('en-US', { timeZone }));

      return (tzDate.getTime() - utcDate.getTime()) / (1000 * 60);
    } catch (error) {
      throw new TimeZoneConversionError(date, 'UTC', timeZone, error as Error);
    }
  }

  /**
   * Get timezone abbreviation for a specific timezone and date
   * @param timeZone - The timezone
   * @param date - The date (optional, defaults to now)
   * @returns Timezone abbreviation (e.g., 'EST', 'PST')
   */
  getTimeZoneAbbreviation(timeZone: string, date: Date = new Date()): string {
    this.validateTimeZone(timeZone);

    try {
      return (
        new Intl.DateTimeFormat('en-US', {
          timeZone,
          timeZoneName: 'short',
        })
          .formatToParts(date)
          .find((part) => part.type === 'timeZoneName')?.value || timeZone
      );
    } catch (error) {
      throw new TimeZoneConversionError(date, 'UTC', timeZone, error as Error);
    }
  }

  /**
   * Format a date in a specific timezone
   * @param date - The date to format
   * @param timeZone - The target timezone
   * @param formatString - The format string (date-fns format)
   * @returns Formatted date string
   */
  formatInTimeZone(
    date: Date,
    timeZone: string,
    formatString: string = 'yyyy-MM-dd HH:mm:ss',
  ): string {
    this.validateTimeZone(timeZone);

    try {
      return formatInTimeZone(date, timeZone, formatString);
    } catch (error) {
      throw new TimeZoneConversionError(date, 'UTC', timeZone, error as Error);
    }
  }
}
