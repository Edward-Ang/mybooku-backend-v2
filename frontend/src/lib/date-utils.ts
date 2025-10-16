/**
 * Date utility functions to handle timezone-safe date operations
 */

/**
 * Formats a Date object to YYYY-MM-DD string using local timezone
 * This avoids timezone conversion issues that occur with toISOString()
 */
export function formatDateForAPI(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a Date object for HTML date input (YYYY-MM-DD)
 * Same as formatDateForAPI but with explicit naming for clarity
 */
export function formatDateForInput(date: Date): string {
  return formatDateForAPI(date);
}

/**
 * Creates a Date object from YYYY-MM-DD string in local timezone
 * This avoids timezone conversion issues
 */
export function parseDateFromInput(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day); // month is 0-indexed
}

/**
 * Checks if two dates represent the same calendar day (ignoring time)
 */
export function isSameDay(date1: Date, date2: Date): boolean {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
}

/**
 * Gets the start of day (00:00:00) for a given date
 */
export function getStartOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * Gets the end of day (23:59:59.999) for a given date
 */
export function getEndOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

/**
 * Checks if a date is today
 */
export function isToday(date: Date): boolean {
  const today = new Date();
  return isSameDay(date, today);
}

/**
 * Checks if a date is in the past (before today)
 */
export function isPastDate(date: Date): boolean {
  const today = getStartOfDay(new Date());
  const compareDate = getStartOfDay(date);
  return compareDate < today;
}

/**
 * Checks if a date is in the future (after today)
 */
export function isFutureDate(date: Date): boolean {
  const today = getStartOfDay(new Date());
  const compareDate = getStartOfDay(date);
  return compareDate > today;
}

/**
 * Converts UTC date to local timezone for display
 * This ensures dates are shown in the user's local timezone
 */
export function convertUTCToLocal(utcDate: Date): Date {
  return new Date(utcDate.getTime());
}

/**
 * Gets today's date in local timezone
 */
export function getTodayLocal(): Date {
  return new Date();
}

/**
 * Checks if a UTC date represents today in local timezone
 */
export function isTodayLocal(utcDate: Date): boolean {
  const localDate = convertUTCToLocal(utcDate);
  const today = getTodayLocal();
  return isSameDay(localDate, today);
}

/**
 * Checks if a UTC date is in the past relative to local timezone
 */
export function isPastLocal(utcDate: Date): boolean {
  const localDate = convertUTCToLocal(utcDate);
  const today = getStartOfDay(getTodayLocal());
  const compareDate = getStartOfDay(localDate);
  return compareDate < today;
}

/**
 * Checks if a UTC date is in the future relative to local timezone
 */
export function isFutureLocal(utcDate: Date): boolean {
  const localDate = convertUTCToLocal(utcDate);
  const today = getStartOfDay(getTodayLocal());
  const compareDate = getStartOfDay(localDate);
  return compareDate > today;
}