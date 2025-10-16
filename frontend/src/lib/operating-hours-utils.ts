/**
 * Operating hours calculation utilities
 * Handles business status, timezone-aware calculations, and next opening/closing times
 */

import { WeeklyAvailability } from '@/components/business/business-availability'
import { DayAvailability, TimePeriod } from '@/components/availability/day-availability-row'

export interface OperatingStatus {
  isOpen: boolean
  message: string
  nextChange?: {
    time: string
    action: 'opens' | 'closes'
    day?: string // For next day if different
  }
}

export interface BusinessHours {
  today: DayAvailability
  isCurrentlyOpen: boolean
  opensAt?: string
  closesAt?: string
  nextOpenDay?: number
  nextOpenTime?: string
}

export interface TimeSlot {
  hour: number
  minute: number
  display12: string // "9:00 AM"
  display24: string // "09:00"
  value: string // "09:00"
}

/**
 * Day names in order (Sunday = 0)
 */
const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
]

/**
 * Converts time string (HH:MM) to minutes since midnight
 */
export function timeToMinutes(timeString: string): number {
  if (!timeString || !timeString.includes(':')) {
    return 0
  }
  
  const [hours, minutes] = timeString.split(':').map(Number)
  if (isNaN(hours) || isNaN(minutes)) {
    return 0
  }
  
  return hours * 60 + minutes
}

/**
 * Converts minutes since midnight to time string (HH:MM)
 */
export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`
}

/**
 * Formats time string to 12-hour format with AM/PM
 */
export function formatTime12Hour(timeString: string): string {
  if (!timeString || !timeString.includes(':')) {
    return ''
  }
  
  const [hours, minutes] = timeString.split(':').map(Number)
  if (isNaN(hours) || isNaN(minutes)) {
    return ''
  }
  
  const period = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours
  
  return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`
}

/**
 * Gets the current day of week (0-6, Sunday = 0)
 */
export function getCurrentDayOfWeek(date: Date = new Date()): number {
  return date.getDay()
}

/**
 * Gets current time in minutes since midnight
 */
export function getCurrentTimeInMinutes(date: Date = new Date()): number {
  return date.getHours() * 60 + date.getMinutes()
}

/**
 * Checks if current time is within business hours for a specific day
 */
export function isWithinBusinessHours(
  dayAvailability: DayAvailability,
  currentTime: number = getCurrentTimeInMinutes()
): boolean {
  if (!dayAvailability.isOpen) {
    return false
  }
  
  // Check if using new periods format
  if (dayAvailability.periods && dayAvailability.periods.length > 0) {
    // Check if current time is within any of the periods
    return dayAvailability.periods.some((period: TimePeriod) => {
      const openTime = timeToMinutes(period.openTime)
      const closeTime = timeToMinutes(period.closeTime)
      
      // Handle overnight hours (e.g., 22:00 - 02:00)
      if (closeTime < openTime) {
        return currentTime >= openTime || currentTime < closeTime
      }
      
      // Normal hours (e.g., 09:00 - 17:00)
      return currentTime >= openTime && currentTime < closeTime
    })
  }
  
  // Fallback to legacy format
  const openTime = timeToMinutes(dayAvailability.openTime)
  const closeTime = timeToMinutes(dayAvailability.closeTime)
  
  // Handle overnight hours (e.g., 22:00 - 02:00)
  if (closeTime < openTime) {
    return currentTime >= openTime || currentTime < closeTime
  }
  
  // Normal hours (e.g., 09:00 - 17:00)
  return currentTime >= openTime && currentTime < closeTime
}

/**
 * Finds the current period and its closing time for multiple periods
 */
function findCurrentPeriodCloseTime(
  dayAvailability: DayAvailability,
  currentTime: number
): string | null {
  if (!dayAvailability.isOpen) {
    return null
  }
  
  // Check if using new periods format
  if (dayAvailability.periods && dayAvailability.periods.length > 0) {
    for (const period of dayAvailability.periods) {
      const openTime = timeToMinutes(period.openTime)
      const closeTime = timeToMinutes(period.closeTime)
      
      // Check if current time is within this period
      if (closeTime < openTime) {
        // Overnight hours
        if (currentTime >= openTime || currentTime < closeTime) {
          return period.closeTime
        }
      } else {
        // Normal hours
        if (currentTime >= openTime && currentTime < closeTime) {
          return period.closeTime
        }
      }
    }
    return null
  }
  
  // Fallback to legacy format
  const openTime = timeToMinutes(dayAvailability.openTime)
  const closeTime = timeToMinutes(dayAvailability.closeTime)
  
  if (closeTime < openTime) {
    // Overnight hours
    if (currentTime >= openTime || currentTime < closeTime) {
      return dayAvailability.closeTime
    }
  } else {
    // Normal hours
    if (currentTime >= openTime && currentTime < closeTime) {
      return dayAvailability.closeTime
    }
  }
  
  return null
}

/**
 * Finds the next opening time for multiple periods
 */
function findNextOpenTimeToday(
  dayAvailability: DayAvailability,
  currentTime: number
): string | null {
  if (!dayAvailability.isOpen) {
    return null
  }
  
  // Check if using new periods format
  if (dayAvailability.periods && dayAvailability.periods.length > 0) {
    // Sort periods by start time to find the next chronological opening
    const sortedPeriods = [...dayAvailability.periods].sort((a, b) => {
      const timeA = timeToMinutes(a.openTime)
      const timeB = timeToMinutes(b.openTime)
      return timeA - timeB
    })
    
    for (const period of sortedPeriods) {
      const openTime = timeToMinutes(period.openTime)
      
      if (currentTime < openTime) {
        return period.openTime
      }
    }
    return null
  }
  
  // Fallback to legacy format
  const openTime = timeToMinutes(dayAvailability.openTime)
  if (currentTime < openTime) {
    return dayAvailability.openTime
  }
  
  return null
}

/**
 * Calculates the current business status
 */
export function calculateBusinessStatus(
  availability: WeeklyAvailability,
  currentDate: Date = new Date()
): OperatingStatus {
  const currentDay = getCurrentDayOfWeek(currentDate)
  const currentTime = getCurrentTimeInMinutes(currentDate)
  const todayAvailability = availability[currentDay]
  
  // If no availability data for today, assume closed
  if (!todayAvailability) {
    const nextOpen = findNextOpenTime(availability, currentDate)
    return {
      isOpen: false,
      message: 'Closed today',
      nextChange: nextOpen ? {
        time: formatTime12Hour(nextOpen.time),
        action: 'opens',
        day: nextOpen.day !== currentDay ? DAY_NAMES[nextOpen.day] : undefined
      } : undefined
    }
  }
  
  // If closed today
  if (!todayAvailability.isOpen) {
    const nextOpen = findNextOpenTime(availability, currentDate)
    return {
      isOpen: false,
      message: 'Closed today',
      nextChange: nextOpen ? {
        time: formatTime12Hour(nextOpen.time),
        action: 'opens',
        day: nextOpen.day !== currentDay ? DAY_NAMES[nextOpen.day] : undefined
      } : undefined
    }
  }
  
  // Check if currently within business hours
  const isCurrentlyOpen = isWithinBusinessHours(todayAvailability, currentTime)
  
  if (isCurrentlyOpen) {
    // Currently open - show closing time for current period
    const currentPeriodCloseTime = findCurrentPeriodCloseTime(todayAvailability, currentTime)
    const closeTimeDisplay = currentPeriodCloseTime || todayAvailability.closeTime
    
    return {
      isOpen: true,
      message: `Open now • Closes at ${formatTime12Hour(closeTimeDisplay)}`,
      nextChange: {
        time: formatTime12Hour(closeTimeDisplay),
        action: 'closes'
      }
    }
  } else {
    // Currently closed but has hours today
    // Check if there's a next opening time today
    const nextOpenTimeToday = findNextOpenTimeToday(todayAvailability, currentTime)
    
    if (nextOpenTimeToday) {
      return {
        isOpen: false,
        message: `Closed • Opens at ${formatTime12Hour(nextOpenTimeToday)}`,
        nextChange: {
          time: formatTime12Hour(nextOpenTimeToday),
          action: 'opens'
        }
      }
    }
    
    // No more opening times today, look for next day
    const nextOpen = findNextOpenTime(availability, currentDate)
    return {
      isOpen: false,
      message: 'Closed',
      nextChange: nextOpen ? {
        time: formatTime12Hour(nextOpen.time),
        action: 'opens',
        day: nextOpen.day !== currentDay ? DAY_NAMES[nextOpen.day] : undefined
      } : undefined
    }
    
    // Fallback
    return {
      isOpen: false,
      message: 'Closed',
      nextChange: undefined
    }
  }
}

/**
 * Finds the next opening time starting from the current date
 */
export function findNextOpenTime(
  availability: WeeklyAvailability,
  currentDate: Date = new Date()
): { day: number; time: string } | null {
  const currentDay = getCurrentDayOfWeek(currentDate)
  const currentTime = getCurrentTimeInMinutes(currentDate)
  
  // Check if there's an opening time later today
  const todayAvailability = availability[currentDay]
  if (todayAvailability?.isOpen) {
    // Check if using new periods format
    if (todayAvailability.periods && todayAvailability.periods.length > 0) {
      // Sort periods by start time to find the next chronological opening
      const sortedPeriods = [...todayAvailability.periods].sort((a, b) => {
        const timeA = timeToMinutes(a.openTime)
        const timeB = timeToMinutes(b.openTime)
        return timeA - timeB
      })
      
      // Find next opening time in any remaining period today
      for (const period of sortedPeriods) {
        const openTime = timeToMinutes(period.openTime)
        if (currentTime < openTime) {
          return {
            day: currentDay,
            time: period.openTime
          }
        }
      }
    } else {
      // Legacy format
      const openTime = timeToMinutes(todayAvailability.openTime)
      
      // If we haven't reached opening time today
      if (currentTime < openTime) {
        return {
          day: currentDay,
          time: todayAvailability.openTime
        }
      }
      
      // Handle overnight hours - if close time is before open time and we're past close time
      const closeTime = timeToMinutes(todayAvailability.closeTime)
      if (closeTime < openTime && currentTime >= closeTime) {
        return {
          day: currentDay,
          time: todayAvailability.openTime
        }
      }
    }
  }
  
  // Look for next open day (up to 7 days ahead)
  for (let i = 1; i <= 7; i++) {
    const checkDay = (currentDay + i) % 7
    const dayAvailability = availability[checkDay]
    
    if (dayAvailability?.isOpen) {
      // Get the first opening time of the day (earliest period)
      if (dayAvailability.periods && dayAvailability.periods.length > 0) {
        // Sort periods to get the earliest opening time
        const sortedPeriods = [...dayAvailability.periods].sort((a, b) => {
          const timeA = timeToMinutes(a.openTime)
          const timeB = timeToMinutes(b.openTime)
          return timeA - timeB
        })
        
        return {
          day: checkDay,
          time: sortedPeriods[0].openTime
        }
      } else {
        return {
          day: checkDay,
          time: dayAvailability.openTime
        }
      }
    }
  }
  
  return null
}

/**
 * Finds the next closing time starting from the current date
 */
export function findNextCloseTime(
  availability: WeeklyAvailability,
  currentDate: Date = new Date()
): { day: number; time: string } | null {
  const currentDay = getCurrentDayOfWeek(currentDate)
  const currentTime = getCurrentTimeInMinutes(currentDate)
  
  // Check if we're currently open and have a closing time today
  const todayAvailability = availability[currentDay]
  if (todayAvailability?.isOpen) {
    const isCurrentlyOpen = isWithinBusinessHours(todayAvailability, currentTime)
    
    if (isCurrentlyOpen) {
      return {
        day: currentDay,
        time: todayAvailability.closeTime
      }
    }
  }
  
  // Look for next open period that will close
  const nextOpen = findNextOpenTime(availability, currentDate)
  if (nextOpen) {
    const nextDayAvailability = availability[nextOpen.day]
    if (nextDayAvailability?.isOpen) {
      return {
        day: nextOpen.day,
        time: nextDayAvailability.closeTime
      }
    }
  }
  
  return null
}

/**
 * Gets business hours information for a specific date
 */
export function getBusinessHours(
  availability: WeeklyAvailability,
  date: Date = new Date()
): BusinessHours {
  const dayOfWeek = getCurrentDayOfWeek(date)
  const todayAvailability = availability[dayOfWeek] || { isOpen: false, openTime: '', closeTime: '' }
  const currentTime = getCurrentTimeInMinutes(date)
  
  const result: BusinessHours = {
    today: todayAvailability,
    isCurrentlyOpen: false
  }
  
  if (todayAvailability.isOpen) {
    result.opensAt = todayAvailability.openTime
    result.closesAt = todayAvailability.closeTime
    result.isCurrentlyOpen = isWithinBusinessHours(todayAvailability, currentTime)
  }
  
  // Find next open day if today is closed
  if (!todayAvailability.isOpen) {
    const nextOpen = findNextOpenTime(availability, date)
    if (nextOpen) {
      result.nextOpenDay = nextOpen.day
      result.nextOpenTime = nextOpen.time
    }
  }
  
  return result
}

/**
 * Formats operating hours for display
 */
export function formatOperatingHours(dayAvailability: DayAvailability): string {
  if (!dayAvailability.isOpen) {
    return 'Closed'
  }
  
  // Check if using new periods format
  if (dayAvailability.periods && dayAvailability.periods.length > 0) {
    // Sort periods by start time (earlier times first)
    const sortedPeriods = [...dayAvailability.periods].sort((a, b) => {
      const timeA = timeToMinutes(a.openTime)
      const timeB = timeToMinutes(b.openTime)
      return timeA - timeB
    })
    
    // Format multiple periods
    const periodStrings = sortedPeriods.map(period => {
      const openTime = formatTime12Hour(period.openTime)
      const closeTime = formatTime12Hour(period.closeTime)
      return `${openTime} - ${closeTime}`
    })
    
    // Join periods with comma and space
    return periodStrings.join(', ')
  }
  
  // Fallback to legacy format
  const openTime = formatTime12Hour(dayAvailability.openTime)
  const closeTime = formatTime12Hour(dayAvailability.closeTime)
  
  return `${openTime} - ${closeTime}`
}

/**
 * Gets a compact status message for business cards
 */
export function getCompactStatusMessage(
  availability: WeeklyAvailability,
  currentDate: Date = new Date()
): string {
  const status = calculateBusinessStatus(availability, currentDate)
  
  if (status.isOpen) {
    return `Open now • Closes ${status.nextChange?.time || ''}`
  }
  
  if (status.nextChange) {
    if (status.nextChange.day) {
      return `Closed • Opens ${status.nextChange.day} ${status.nextChange.time}`
    } else {
      return `Closed • Opens ${status.nextChange.time}`
    }
  }
  
  return 'Closed'
}

/**
 * Checks if a business is open 24/7
 */
export function isOpen24Hours(availability: WeeklyAvailability): boolean {
  // Check if all days are open
  for (let day = 0; day < 7; day++) {
    const dayAvailability = availability[day]
    if (!dayAvailability?.isOpen) {
      return false
    }
    
    // Check if any day has restricted hours
    if (dayAvailability.openTime !== '00:00' || dayAvailability.closeTime !== '23:59') {
      return false
    }
  }
  
  return true
}

/**
 * Gets the total operating hours per week in minutes
 */
export function getTotalWeeklyHours(availability: WeeklyAvailability): number {
  let totalMinutes = 0
  
  for (let day = 0; day < 7; day++) {
    const dayAvailability = availability[day]
    if (dayAvailability?.isOpen) {
      const openTime = timeToMinutes(dayAvailability.openTime)
      const closeTime = timeToMinutes(dayAvailability.closeTime)
      
      // Handle overnight hours
      if (closeTime < openTime) {
        totalMinutes += (24 * 60) - openTime + closeTime
      } else {
        totalMinutes += closeTime - openTime
      }
    }
  }
  
  return totalMinutes
}

/**
 * Formats total weekly hours for display
 */
export function formatWeeklyHours(availability: WeeklyAvailability): string {
  const totalMinutes = getTotalWeeklyHours(availability)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  
  if (minutes === 0) {
    return `${hours} hours/week`
  }
  
  return `${hours}h ${minutes}m/week`
}

/**
 * Timezone-aware business status calculation
 * Uses the browser's timezone or a specified timezone
 */
export function calculateBusinessStatusWithTimezone(
  availability: WeeklyAvailability,
  timezone?: string
): OperatingStatus {
  let currentDate: Date
  
  if (timezone) {
    // Create date in specified timezone
    const now = new Date()
    const utc = now.getTime() + (now.getTimezoneOffset() * 60000)
    
    try {
      // Use Intl.DateTimeFormat to get timezone offset
      const targetTime = new Intl.DateTimeFormat('en', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).formatToParts(now)
      
      const year = parseInt(targetTime.find(part => part.type === 'year')?.value || '0')
      const month = parseInt(targetTime.find(part => part.type === 'month')?.value || '0') - 1
      const day = parseInt(targetTime.find(part => part.type === 'day')?.value || '0')
      const hour = parseInt(targetTime.find(part => part.type === 'hour')?.value || '0')
      const minute = parseInt(targetTime.find(part => part.type === 'minute')?.value || '0')
      const second = parseInt(targetTime.find(part => part.type === 'second')?.value || '0')
      
      currentDate = new Date(year, month, day, hour, minute, second)
    } catch (error) {
      // Fallback to local time if timezone parsing fails
      currentDate = new Date()
    }
  } else {
    currentDate = new Date()
  }
  
  return calculateBusinessStatus(availability, currentDate)
}