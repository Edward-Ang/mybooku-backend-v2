/**
 * Frontend timezone utilities for detection, formatting, and validation
 * Enhanced with comprehensive error handling, validation, and memoization for performance
 * Implements requirements 6.1, 6.2, 6.3, 2.1, 2.2, 3.4, 5.3, 5.4, 7.4, 7.1, 7.2
 */

import { 
  timeZoneErrorHandler, 
  TimeZoneErrorContext, 
  TimeZoneFallbackResult 
} from './timezone-error-handler';

/**
 * Memoization cache for timezone operations
 */
interface MemoCache<T> {
  value: T;
  timestamp: number;
  ttl: number;
}

class TimeZoneMemoCache {
  private formatCache = new Map<string, MemoCache<string>>();
  private conversionCache = new Map<string, MemoCache<Date>>();
  private validationCache = new Map<string, MemoCache<boolean>>();
  private offsetCache = new Map<string, MemoCache<number>>();
  private abbreviationCache = new Map<string, MemoCache<string>>();
  
  private readonly DEFAULT_TTL = 5 * 60 * 1000; // 5 minutes
  private readonly MAX_CACHE_SIZE = 500;

  private generateKey(...args: any[]): string {
    return args.map(arg => 
      arg instanceof Date ? arg.toISOString() : String(arg)
    ).join('|');
  }

  private isExpired<T>(entry: MemoCache<T>): boolean {
    return Date.now() - entry.timestamp > entry.ttl;
  }

  private evictOldEntries<T>(cache: Map<string, MemoCache<T>>): void {
    if (cache.size < this.MAX_CACHE_SIZE) return;
    
    const entries = Array.from(cache.entries());
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
    
    // Remove oldest 20% of entries
    const toRemove = Math.floor(entries.length * 0.2);
    for (let i = 0; i < toRemove; i++) {
      cache.delete(entries[i][0]);
    }
  }

  get<T>(cache: Map<string, MemoCache<T>>, key: string): T | null {
    const entry = cache.get(key);
    if (!entry || this.isExpired(entry)) {
      if (entry) cache.delete(key);
      return null;
    }
    return entry.value;
  }

  set<T>(cache: Map<string, MemoCache<T>>, key: string, value: T, ttl = this.DEFAULT_TTL): void {
    this.evictOldEntries(cache);
    cache.set(key, {
      value,
      timestamp: Date.now(),
      ttl,
    });
  }

  // Specific cache methods
  getFormat(key: string): string | null {
    return this.get(this.formatCache, key);
  }

  setFormat(key: string, value: string): void {
    this.set(this.formatCache, key, value);
  }

  getConversion(key: string): Date | null {
    return this.get(this.conversionCache, key);
  }

  setConversion(key: string, value: Date): void {
    this.set(this.conversionCache, key, value);
  }

  getValidation(key: string): boolean | null {
    return this.get(this.validationCache, key);
  }

  setValidation(key: string, value: boolean): void {
    this.set(this.validationCache, key, value, 60 * 60 * 1000); // 1 hour for validation
  }

  getOffset(key: string): number | null {
    return this.get(this.offsetCache, key);
  }

  setOffset(key: string, value: number): void {
    this.set(this.offsetCache, key, value);
  }

  getAbbreviation(key: string): string | null {
    return this.get(this.abbreviationCache, key);
  }

  setAbbreviation(key: string, value: string): void {
    this.set(this.abbreviationCache, key, value);
  }

  clear(): void {
    this.formatCache.clear();
    this.conversionCache.clear();
    this.validationCache.clear();
    this.offsetCache.clear();
    this.abbreviationCache.clear();
  }

  getStats() {
    return {
      format: this.formatCache.size,
      conversion: this.conversionCache.size,
      validation: this.validationCache.size,
      offset: this.offsetCache.size,
      abbreviation: this.abbreviationCache.size,
    };
  }
}

// Global memoization cache instance
const memoCache = new TimeZoneMemoCache();

export interface TimeZoneInfo {
  value: string;
  label: string;
  offset: string;
  offsetMinutes: number;
}

export interface DSTTransition {
  spring?: Date;
  fall?: Date;
}

export interface TimeZoneOperationResult<T> {
  success: boolean;
  result?: T;
  error?: string;
  warnings?: string[];
  fallbackUsed?: boolean;
}

/**
 * Detects the user's timezone using browser Intl API with enhanced error handling
 * Requirement 6.1: Provide searchable list of supported timezones
 */
export function detectUserTimeZone(): TimeZoneOperationResult<string> {
  const context: TimeZoneErrorContext = {
    operation: 'detectUserTimeZone',
    component: 'timezone-utils',
  };

  try {
    const detectedTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    
    // Validate the detected timezone
    const validationResult = timeZoneErrorHandler.validateTimeZoneWithContext(detectedTimeZone, context);
    
    if (validationResult.success) {
      return {
        success: true,
        result: detectedTimeZone,
      };
    } else {
      // Fallback to UTC if detection fails validation
      return {
        success: true,
        result: 'UTC',
        warnings: [`Detected timezone '${detectedTimeZone}' failed validation, using UTC`],
        fallbackUsed: true,
      };
    }
  } catch (error) {
    const fallbackResult = timeZoneErrorHandler.handleInvalidTimeZone('', context, 'UTC');
    
    return {
      success: true,
      result: fallbackResult.result || 'UTC',
      error: 'Failed to detect user timezone',
      warnings: ['Browser timezone detection failed, using UTC as fallback'],
      fallbackUsed: true,
    };
  }
}

/**
 * Formats time with timezone context for consistent display with enhanced error handling and memoization
 * Requirements 2.1, 2.2: Display times in user's timezone with clear timezone info
 * Requirements 7.1, 7.2: Performance optimization with caching
 */
export function formatTimeWithZone(
  date: Date,
  timeZone: string,
  options: Intl.DateTimeFormatOptions = {}
): TimeZoneOperationResult<string> {
  const context: TimeZoneErrorContext = {
    operation: 'formatTimeWithZone',
    component: 'timezone-utils',
    originalTimeZone: timeZone,
    dateTime: date,
  };

  // Create cache key for memoization
  let cacheKey: string;
  try {
    cacheKey = `${date.toISOString()}_${timeZone}_${JSON.stringify(options)}`;
  } catch (error) {
    // Handle invalid dates
    cacheKey = `invalid_date_${Date.now()}_${timeZone}_${JSON.stringify(options)}`;
  }
  
  // Check memoization cache first
  const cachedResult = memoCache.getFormat(cacheKey);
  if (cachedResult) {
    return {
      success: true,
      result: cachedResult,
    };
  }

  const formatOperation = () => {
    const defaultOptions: Intl.DateTimeFormatOptions = {
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
      ...options,
    };

    return new Intl.DateTimeFormat('en-US', {
      ...defaultOptions,
      timeZone,
    }).format(date);
  };

  try {
    // Validate timezone first
    const validationResult = timeZoneErrorHandler.validateTimeZoneWithContext(timeZone, context);
    
    if (!validationResult.success) {
      // Try with fallback timezone
      const fallbackResult = timeZoneErrorHandler.handleInvalidTimeZone(timeZone, context, 'UTC');
      
      if (fallbackResult.success) {
        try {
          const formattedTime = formatOperation();
          // Cache the successful result
          memoCache.setFormat(cacheKey, formattedTime);
          return {
            success: true,
            result: formattedTime,
            warnings: fallbackResult.warnings,
            fallbackUsed: true,
          };
        } catch (formatError) {
          // If formatting still fails, use basic format
          const basicFormat = date.toLocaleString();
          // Cache the fallback result with shorter TTL
          memoCache.setFormat(cacheKey, basicFormat);
          return {
            success: true,
            result: basicFormat,
            warnings: [...(fallbackResult.warnings || []), 'Fallback formatting used'],
            fallbackUsed: true,
          };
        }
      }
    }

    const formattedTime = formatOperation();
    // Cache the successful result
    memoCache.setFormat(cacheKey, formattedTime);
    return {
      success: true,
      result: formattedTime,
    };
  } catch (error) {
    // Fallback to basic formatting
    const fallbackTime = date.toLocaleString();
    // Cache the fallback result
    memoCache.setFormat(cacheKey, fallbackTime);
    
    return {
      success: true,
      result: fallbackTime,
      error: `Failed to format time for timezone ${timeZone}`,
      warnings: [`Timezone formatting failed, using basic format: ${fallbackTime}`],
      fallbackUsed: true,
    };
  }
}

/**
 * Gets timezone abbreviation for a specific date and timezone with memoization
 * Requirement 2.1: Show timezone abbreviation (e.g., EST, PST, UTC)
 * Requirements 7.1, 7.2: Performance optimization with caching
 */
export function formatTimeZoneAbbreviation(timeZone: string, date: Date = new Date()): string {
  // Create cache key for memoization
  const cacheKey = `${timeZone}_${date.toDateString()}`;
  
  // Check memoization cache first
  const cachedResult = memoCache.getAbbreviation(cacheKey);
  if (cachedResult) {
    return cachedResult;
  }

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'short',
    });
    
    const parts = formatter.formatToParts(date);
    const timeZonePart = parts.find(part => part.type === 'timeZoneName');
    const result = timeZonePart?.value || timeZone;
    
    // Cache the result
    memoCache.setAbbreviation(cacheKey, result);
    return result;
  } catch (error) {
    console.warn(`Failed to get timezone abbreviation for ${timeZone}:`, error);
    // Cache the fallback result
    memoCache.setAbbreviation(cacheKey, timeZone);
    return timeZone;
  }
}

/**
 * Converts UTC date to display time in specified timezone with enhanced error handling and memoization
 * Requirements 2.1, 2.2: Convert times to user's timezone for display
 * Requirements 7.1, 7.2: Performance optimization with caching
 */
export function convertToDisplayTime(utcDate: Date, timeZone: string): TimeZoneOperationResult<Date> {
  const context: TimeZoneErrorContext = {
    operation: 'convertToDisplayTime',
    component: 'timezone-utils',
    originalTimeZone: 'UTC',
    targetTimeZone: timeZone,
    dateTime: utcDate,
  };

  // Create cache key for memoization (round to nearest minute for better cache hits)
  let cacheKey: string;
  try {
    const roundedDate = new Date(utcDate);
    if (isNaN(roundedDate.getTime())) {
      cacheKey = `invalid_date_${Date.now()}_${timeZone}`;
    } else {
      roundedDate.setSeconds(0, 0);
      cacheKey = `${roundedDate.toISOString()}_${timeZone}`;
    }
  } catch (error) {
    cacheKey = `invalid_date_${Date.now()}_${timeZone}`;
  }
  
  // Check memoization cache first
  const cachedResult = memoCache.getConversion(cacheKey);
  if (cachedResult) {
    return {
      success: true,
      result: cachedResult,
    };
  }

  const conversionOperation = () => {
    // Use Intl.DateTimeFormat to get the time in the target timezone
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    
    const parts = formatter.formatToParts(utcDate);
    const partsObj = parts.reduce((acc, part) => {
      acc[part.type] = part.value;
      return acc;
    }, {} as Record<string, string>);
    
    // Create a new date from the formatted parts
    const localDateString = `${partsObj.year}-${partsObj.month}-${partsObj.day}T${partsObj.hour}:${partsObj.minute}:${partsObj.second}`;
    return new Date(localDateString);
  };

  try {
    // Validate timezone first
    const validationResult = timeZoneErrorHandler.validateTimeZoneWithContext(timeZone, context);
    
    if (!validationResult.success) {
      // Try with fallback timezone
      const fallbackResult = timeZoneErrorHandler.handleInvalidTimeZone(timeZone, context, 'UTC');
      
      if (fallbackResult.success) {
        // Retry conversion with fallback timezone
        const fallbackContext = { ...context, targetTimeZone: fallbackResult.result };
        const convertedTime = convertToDisplayTime(utcDate, fallbackResult.result!);
        
        // Cache the fallback result
        if (convertedTime.result) {
          memoCache.setConversion(cacheKey, convertedTime.result);
        }
        
        return {
          success: true,
          result: convertedTime.result || utcDate,
          warnings: [
            ...(fallbackResult.warnings || []),
            ...(convertedTime.warnings || []),
          ],
          fallbackUsed: true,
        };
      }
    }

    const convertedTime = conversionOperation();
    // Cache the successful result
    memoCache.setConversion(cacheKey, convertedTime);
    
    return {
      success: true,
      result: convertedTime,
    };
  } catch (error) {
    // Cache the fallback result
    memoCache.setConversion(cacheKey, utcDate);
    
    return {
      success: true,
      result: utcDate,
      error: `Failed to convert time to timezone ${timeZone}`,
      warnings: [`Timezone conversion failed, returning original UTC time`],
      fallbackUsed: true,
    };
  }
}

/**
 * Gets timezone offset in minutes for a specific timezone and date with memoization
 * Requirements 7.1, 7.2: Performance optimization with caching
 */
function getTimezoneOffset(timeZone: string, date: Date): number {
  // Create cache key for memoization (use date string for daily caching)
  const cacheKey = `${timeZone}_${date.toDateString()}`;
  
  // Check memoization cache first
  const cachedResult = memoCache.getOffset(cacheKey);
  if (cachedResult !== null) {
    return cachedResult;
  }

  try {
    const utcDate = new Date(date.toLocaleString('en-US', { timeZone: 'UTC' }));
    const targetDate = new Date(date.toLocaleString('en-US', { timeZone }));
    const result = (utcDate.getTime() - targetDate.getTime()) / (1000 * 60);
    
    // Cache the result
    memoCache.setOffset(cacheKey, result);
    return result;
  } catch (error) {
    console.warn(`Failed to get timezone offset for ${timeZone}:`, error);
    // Cache the fallback result
    memoCache.setOffset(cacheKey, 0);
    return 0;
  }
}

/**
 * Validates if a timezone string is supported with detailed error information
 * Requirement 6.3: Validate timezone inputs
 */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone });
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Enhanced timezone validation with detailed results and memoization
 * Requirement 6.3: Validate timezone inputs with comprehensive error handling
 * Requirements 7.1, 7.2: Performance optimization with caching
 */
export function validateTimeZone(timeZone: string): TimeZoneOperationResult<boolean> {
  const context: TimeZoneErrorContext = {
    operation: 'validateTimeZone',
    component: 'timezone-utils',
    originalTimeZone: timeZone,
  };

  // Check memoization cache first
  const cachedResult = memoCache.getValidation(timeZone);
  if (cachedResult !== null) {
    return {
      success: cachedResult,
      result: cachedResult,
    };
  }

  const validationResult = timeZoneErrorHandler.validateTimeZoneWithContext(timeZone, context);
  
  if (validationResult.success) {
    // Cache the positive result
    memoCache.setValidation(timeZone, true);
    return {
      success: true,
      result: true,
    };
  } else {
    // Cache the negative result
    memoCache.setValidation(timeZone, false);
    return {
      success: false,
      result: false,
      error: validationResult.error?.message || `Invalid timezone: ${timeZone}`,
      warnings: validationResult.warnings,
    };
  }
}

/**
 * Gets a comprehensive list of supported timezones with labels and offsets
 * Requirement 6.1: Provide searchable list of supported timezones
 */
export function getTimeZonesList(): TimeZoneInfo[] {
  const timeZones = [
    // Major US timezones
    'America/New_York',
    'America/Chicago',
    'America/Denver',
    'America/Los_Angeles',
    'America/Anchorage',
    'Pacific/Honolulu',
    
    // Major European timezones
    'Europe/London',
    'Europe/Paris',
    'Europe/Berlin',
    'Europe/Rome',
    'Europe/Madrid',
    'Europe/Amsterdam',
    'Europe/Brussels',
    'Europe/Vienna',
    'Europe/Zurich',
    'Europe/Stockholm',
    'Europe/Oslo',
    'Europe/Copenhagen',
    'Europe/Helsinki',
    'Europe/Warsaw',
    'Europe/Prague',
    'Europe/Budapest',
    'Europe/Bucharest',
    'Europe/Athens',
    'Europe/Istanbul',
    'Europe/Moscow',
    
    // Major Asian timezones
    'Asia/Tokyo',
    'Asia/Shanghai',
    'Asia/Hong_Kong',
    'Asia/Singapore',
    'Asia/Seoul',
    'Asia/Taipei',
    'Asia/Bangkok',
    'Asia/Jakarta',
    'Asia/Manila',
    'Asia/Kuala_Lumpur',
    'Asia/Mumbai',
    'Asia/Kolkata',
    'Asia/Dubai',
    'Asia/Riyadh',
    'Asia/Tehran',
    
    // Major Australian/Pacific timezones
    'Australia/Sydney',
    'Australia/Melbourne',
    'Australia/Brisbane',
    'Australia/Perth',
    'Australia/Adelaide',
    'Pacific/Auckland',
    'Pacific/Fiji',
    
    // Major Canadian timezones
    'America/Toronto',
    'America/Vancouver',
    'America/Montreal',
    'America/Halifax',
    'America/Winnipeg',
    'America/Edmonton',
    
    // Major South American timezones
    'America/Sao_Paulo',
    'America/Buenos_Aires',
    'America/Santiago',
    'America/Lima',
    'America/Bogota',
    'America/Caracas',
    
    // Major African timezones
    'Africa/Cairo',
    'Africa/Lagos',
    'Africa/Johannesburg',
    'Africa/Nairobi',
    'Africa/Casablanca',
    
    // UTC
    'UTC',
  ];

  return timeZones
    .filter(isValidTimeZone)
    .map(timeZone => {
      const now = new Date();
      const offset = getTimezoneOffsetString(timeZone, now);
      const offsetMinutes = getTimezoneOffset(timeZone, now);
      
      return {
        value: timeZone,
        label: formatTimeZoneLabel(timeZone),
        offset,
        offsetMinutes,
      };
    })
    .sort((a, b) => {
      // Sort by offset first, then by label
      if (a.offsetMinutes !== b.offsetMinutes) {
        return a.offsetMinutes - b.offsetMinutes;
      }
      return a.label.localeCompare(b.label);
    });
}

/**
 * Formats timezone offset as string (e.g., "UTC-5", "UTC+2")
 */
function getTimezoneOffsetString(timeZone: string, date: Date): string {
  try {
    const offsetMinutes = getTimezoneOffset(timeZone, date);
    const hours = Math.floor(Math.abs(offsetMinutes) / 60);
    const minutes = Math.abs(offsetMinutes) % 60;
    const sign = offsetMinutes <= 0 ? '+' : '-';
    
    if (minutes === 0) {
      return `UTC${sign}${hours}`;
    } else {
      return `UTC${sign}${hours}:${minutes.toString().padStart(2, '0')}`;
    }
  } catch (error) {
    return 'UTC+0';
  }
}

/**
 * Formats timezone identifier into human-readable label
 */
function formatTimeZoneLabel(timeZone: string): string {
  if (timeZone === 'UTC') {
    return 'UTC (Coordinated Universal Time)';
  }
  
  const parts = timeZone.split('/');
  const city = parts[parts.length - 1].replace(/_/g, ' ');
  const region = parts[0];
  
  return `${city} (${region})`;
}

/**
 * Checks if DST is currently active for a timezone
 * Requirement 6.3: Add DST detection utilities for frontend use
 */
export function isDSTActive(timeZone: string, date: Date = new Date()): boolean {
  try {
    // Get the timezone offset for January (standard time) and July (potentially DST)
    const january = new Date(date.getFullYear(), 0, 1);
    const july = new Date(date.getFullYear(), 6, 1);
    
    const januaryOffset = getTimezoneOffset(timeZone, january);
    const julyOffset = getTimezoneOffset(timeZone, july);
    const currentOffset = getTimezoneOffset(timeZone, date);
    
    // If the timezone observes DST, the offsets will be different
    const observesDST = januaryOffset !== julyOffset;
    
    if (!observesDST) {
      return false;
    }
    
    // DST is active if current offset matches the summer offset
    const summerOffset = Math.min(januaryOffset, julyOffset);
    return currentOffset === summerOffset;
  } catch (error) {
    console.warn(`Failed to check DST status for ${timeZone}:`, error);
    return false;
  }
}

/**
 * Gets DST transition dates for a specific year and timezone
 * Requirement 6.3: Add DST detection utilities for frontend use
 */
export function getDSTTransitionDates(timeZone: string, year: number): DSTTransition {
  try {
    const transitions: DSTTransition = {};
    
    // Check each month for DST transitions
    for (let month = 0; month < 12; month++) {
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);
      
      const firstOffset = getTimezoneOffset(timeZone, firstDay);
      const lastOffset = getTimezoneOffset(timeZone, lastDay);
      
      if (firstOffset !== lastOffset) {
        // There's a transition in this month, find the exact date
        const transitionDate = findTransitionDate(timeZone, year, month);
        
        if (transitionDate) {
          // Determine if this is spring forward or fall back
          if (firstOffset > lastOffset) {
            // Spring forward (offset decreases)
            transitions.spring = transitionDate;
          } else {
            // Fall back (offset increases)
            transitions.fall = transitionDate;
          }
        }
      }
    }
    
    return transitions;
  } catch (error) {
    console.warn(`Failed to get DST transitions for ${timeZone} in ${year}:`, error);
    return {};
  }
}

/**
 * Finds the exact date of DST transition within a month
 */
function findTransitionDate(timeZone: string, year: number, month: number): Date | null {
  try {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    
    for (let day = 1; day <= daysInMonth; day++) {
      const currentDay = new Date(year, month, day);
      const nextDay = new Date(year, month, day + 1);
      
      const currentOffset = getTimezoneOffset(timeZone, currentDay);
      const nextOffset = getTimezoneOffset(timeZone, nextDay);
      
      if (currentOffset !== nextOffset) {
        return currentDay;
      }
    }
    
    return null;
  } catch (error) {
    return null;
  }
}

/**
 * Formats a date with dual timezone display (user and business)
 * Requirement 2.2: Show times in both user and business timezones when different
 */
export function formatDualTimeZone(
  date: Date,
  userTimeZone: string,
  businessTimeZone: string,
  options: Intl.DateTimeFormatOptions = {}
): string {
  if (userTimeZone === businessTimeZone) {
    const result = formatTimeWithZone(date, userTimeZone, options);
    return result.result || date.toLocaleString();
  }
  
  const userTimeResult = formatTimeWithZone(date, userTimeZone, options);
  const businessTimeResult = formatTimeWithZone(date, businessTimeZone, options);
  
  const userTime = userTimeResult.result || date.toLocaleString();
  const businessTime = businessTimeResult.result || date.toLocaleString();
  
  return `${userTime} (${businessTime} business time)`;
}

/**
 * Checks if a time falls during a DST transition period
 * Requirement 6.3: Handle DST edge cases
 */
export function isDSTTransitionTime(date: Date, timeZone: string): boolean {
  try {
    const year = date.getFullYear();
    const transitions = getDSTTransitionDates(timeZone, year);
    
    if (!transitions.spring && !transitions.fall) {
      return false;
    }
    
    // Check if the date falls on a transition day
    const dateString = date.toDateString();
    
    if (transitions.spring && transitions.spring.toDateString() === dateString) {
      return true;
    }
    
    if (transitions.fall && transitions.fall.toDateString() === dateString) {
      return true;
    }
    
    return false;
  } catch (error) {
    console.warn(`Failed to check DST transition for ${timeZone}:`, error);
    return false;
  }
}

/**
 * Gets current time in a specific timezone
 * Requirement 2.1: Display times in user's timezone
 */
export function getCurrentTimeInTimeZone(timeZone: string): Date {
  try {
    // Return the current time but formatted for the timezone
    // This is mainly for display purposes
    const now = new Date();
    
    // Use Intl to format the current time in the target timezone
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    
    const formatted = formatter.format(now);
    return new Date(formatted);
  } catch (error) {
    console.warn(`Failed to get current time in ${timeZone}:`, error);
    return new Date();
  }
}

/**
 * Cache management utilities for timezone operations
 * Requirements 7.1, 7.2: Performance optimization with cache management
 */

/**
 * Clear all memoization caches
 */
export function clearTimeZoneCaches(): void {
  memoCache.clear();
}

/**
 * Get cache statistics for monitoring performance
 */
export function getTimeZoneCacheStats() {
  return memoCache.getStats();
}

/**
 * Preload commonly used timezone data into cache
 */
export function preloadTimeZoneCache(commonTimeZones: string[] = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Tokyo',
]): void {
  const now = new Date();
  
  // Preload validation cache
  commonTimeZones.forEach(timeZone => {
    try {
      const isValid = isValidTimeZone(timeZone);
      memoCache.setValidation(timeZone, isValid);
    } catch (error) {
      memoCache.setValidation(timeZone, false);
    }
  });

  // Preload abbreviation cache for current date
  commonTimeZones.forEach(timeZone => {
    try {
      formatTimeZoneAbbreviation(timeZone, now);
    } catch (error) {
      // Error will be cached by the function
    }
  });

  // Preload offset cache for current date
  commonTimeZones.forEach(timeZone => {
    try {
      getTimezoneOffset(timeZone, now);
    } catch (error) {
      // Error will be cached by the function
    }
  });
}