/**
 * Utility functions for converting between API availability format and WeeklyAvailability format
 */

import { WeeklyAvailability } from '@/components/business/business-availability'
import { createDefaultDayAvailability, TimePeriod } from '@/components/availability/day-availability-row'

export interface ApiAvailabilityPeriod {
  openTime: string
  closeTime: string
  spansMidnight?: boolean
}

export interface ApiAvailability {
  dayOfWeek: number
  isClosed: boolean
  openTime?: string | null
  closeTime?: string | null
  periods?: ApiAvailabilityPeriod[]
}

/**
 * Utility function to ensure time is in HH:MM format
 */
function formatTimeToHHMM(time: string | null): string | null {
  if (!time) return null;

  // If time already in HH:MM format, return as is
  if (/^\d{2}:\d{2}$/.test(time)) {
    return time;
  }

  // If time in HH:MM:SS format, strip seconds
  if (/^\d{2}:\d{2}:\d{2}$/.test(time)) {
    return time.substring(0, 5);
  }

  // For any other format, try to parse and reformat
  try {
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours, 10);
    const m = parseInt(minutes, 10);

    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
    }
  } catch (e) {
    console.warn('Invalid time format:', time);
  }

  return null;
}

/**
 * Helper to check if time period spans midnight
 */
function spansMidnight(openTime: string, closeTime: string): boolean {
  return openTime >= closeTime
}

/**
 * Convert API availability array to WeeklyAvailability format
 */
export function convertApiToWeeklyAvailability(apiAvailability?: ApiAvailability[]): WeeklyAvailability {
  const weeklyAvailability: WeeklyAvailability = {}

  // Initialize all days as closed by default
  for (let day = 0; day < 7; day++) {
    weeklyAvailability[day] = createDefaultDayAvailability(false)
  }

  // Process API availability data
  if (apiAvailability) {
    apiAvailability.forEach(dayData => {
      const { dayOfWeek, isClosed, openTime, closeTime, periods } = dayData

      if (dayOfWeek >= 0 && dayOfWeek <= 6) {
        const isOpen = !isClosed

        if (isOpen) {
          // Check if API data includes periods
          if (periods && periods.length > 0) {
            // New format with periods
            weeklyAvailability[dayOfWeek] = {
              isOpen: true,
              // Keep legacy fields for backward compatibility (use first and last period)
              openTime: formatTimeToHHMM(periods[0].openTime) || '09:00',
              closeTime: formatTimeToHHMM(periods[periods.length - 1].closeTime) || '17:00',
              // Include all periods
              periods: periods.map(period => ({
                openTime: formatTimeToHHMM(period.openTime) || '09:00',
                closeTime: formatTimeToHHMM(period.closeTime) || '17:00',
                spansMidnight: period.spansMidnight,
              })),
            }
          } else {
            // Legacy format
            weeklyAvailability[dayOfWeek] = {
              isOpen: true,
              openTime: formatTimeToHHMM(openTime || '09:00') || '09:00',
              closeTime: formatTimeToHHMM(closeTime || '17:00') || '17:00',
            }
          }
        } else {
          weeklyAvailability[dayOfWeek] = createDefaultDayAvailability(false)
        }
      }
    })
  }

  return weeklyAvailability
}

/**
 * Convert WeeklyAvailability format to API availability array
 */
export function convertWeeklyToApiAvailability(weeklyAvailability: WeeklyAvailability): ApiAvailability[] {
  const apiAvailability: ApiAvailability[] = []

  Object.entries(weeklyAvailability).forEach(([dayStr, dayData]) => {
    const dayOfWeek = parseInt(dayStr)

    if (!dayData.isOpen) {
      apiAvailability.push({
        dayOfWeek,
        isClosed: true,
      })
      return
    }

    // Check if using new periods format or legacy format
    if (dayData.periods && dayData.periods.length > 0) {
      // New format with multiple periods
      const formattedPeriods = dayData.periods.map(period => ({
        openTime: formatTimeToHHMM(period.openTime)!,
        closeTime: formatTimeToHHMM(period.closeTime)!,
        spansMidnight: period.spansMidnight ?? spansMidnight(period.openTime, period.closeTime),
      }));

      apiAvailability.push({
        dayOfWeek,
        isClosed: false,
        periods: formattedPeriods,
        // For backward compatibility, include first period's times
        openTime: formattedPeriods[0]?.openTime,
        closeTime: formattedPeriods[formattedPeriods.length - 1]?.closeTime,
      })
    } else {
      // Legacy format with single openTime/closeTime
      const formattedOpenTime = formatTimeToHHMM(dayData.openTime);
      const formattedCloseTime = formatTimeToHHMM(dayData.closeTime);

      apiAvailability.push({
        dayOfWeek,
        isClosed: false,
        openTime: formattedOpenTime,
        closeTime: formattedCloseTime,
        // Create a single period for the legacy format
        periods: formattedOpenTime && formattedCloseTime ? [{
          openTime: formattedOpenTime,
          closeTime: formattedCloseTime,
          spansMidnight: spansMidnight(formattedOpenTime, formattedCloseTime),
        }] : undefined,
      })
    }
  })

  return apiAvailability.sort((a, b) => a.dayOfWeek - b.dayOfWeek)
}