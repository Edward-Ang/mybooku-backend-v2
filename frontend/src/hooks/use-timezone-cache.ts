import { useCallback, useEffect, useMemo } from 'react';
import { 
  clearTimeZoneCaches, 
  getTimeZoneCacheStats, 
  preloadTimeZoneCache,
  formatTimeWithZone,
  convertToDisplayTime,
  formatTimeZoneAbbreviation,
  validateTimeZone,
} from '../lib/timezone-utils';

/**
 * Custom hook for optimized timezone operations with caching
 * Implements requirements 7.1, 7.2 for frontend performance optimization
 */
export function useTimezoneCache() {
  // Preload common timezones on mount
  useEffect(() => {
    preloadTimeZoneCache();
  }, []);

  // Memoized timezone formatting function
  const formatTime = useCallback((
    date: Date,
    timeZone: string,
    options?: Intl.DateTimeFormatOptions
  ) => {
    return formatTimeWithZone(date, timeZone, options);
  }, []);

  // Memoized timezone conversion function
  const convertTime = useCallback((utcDate: Date, timeZone: string) => {
    return convertToDisplayTime(utcDate, timeZone);
  }, []);

  // Memoized timezone abbreviation function
  const getAbbreviation = useCallback((timeZone: string, date?: Date) => {
    return formatTimeZoneAbbreviation(timeZone, date);
  }, []);

  // Memoized timezone validation function
  const validateTz = useCallback((timeZone: string) => {
    return validateTimeZone(timeZone);
  }, []);

  // Cache management functions
  const clearCaches = useCallback(() => {
    clearTimeZoneCaches();
  }, []);

  const getCacheStats = useCallback(() => {
    return getTimeZoneCacheStats();
  }, []);

  const preloadCache = useCallback((timeZones?: string[]) => {
    preloadTimeZoneCache(timeZones);
  }, []);

  // Return memoized object to prevent unnecessary re-renders
  return useMemo(() => ({
    formatTime,
    convertTime,
    getAbbreviation,
    validateTz,
    clearCaches,
    getCacheStats,
    preloadCache,
  }), [
    formatTime,
    convertTime,
    getAbbreviation,
    validateTz,
    clearCaches,
    getCacheStats,
    preloadCache,
  ]);
}

/**
 * Hook for timezone cache statistics monitoring
 */
export function useTimezoneCacheStats() {
  const getCacheStats = useCallback(() => {
    return getTimeZoneCacheStats();
  }, []);

  return { getCacheStats };
}

/**
 * Hook for batch timezone operations with optimized caching
 */
export function useBatchTimezoneOperations() {
  const formatMultipleTimes = useCallback((
    operations: Array<{
      date: Date;
      timeZone: string;
      options?: Intl.DateTimeFormatOptions;
    }>
  ) => {
    return operations.map(({ date, timeZone, options }) => 
      formatTimeWithZone(date, timeZone, options)
    );
  }, []);

  const convertMultipleTimes = useCallback((
    operations: Array<{
      utcDate: Date;
      timeZone: string;
    }>
  ) => {
    return operations.map(({ utcDate, timeZone }) => 
      convertToDisplayTime(utcDate, timeZone)
    );
  }, []);

  return useMemo(() => ({
    formatMultipleTimes,
    convertMultipleTimes,
  }), [formatMultipleTimes, convertMultipleTimes]);
}