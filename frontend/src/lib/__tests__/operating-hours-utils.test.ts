/**
 * Tests for operating hours calculation utilities
 */

import {
  timeToMinutes,
  minutesToTime,
  formatTime12Hour,
  getCurrentDayOfWeek,
  getCurrentTimeInMinutes,
  isWithinBusinessHours,
  calculateBusinessStatus,
  findNextOpenTime,
  findNextCloseTime,
  getBusinessHours,
  formatOperatingHours,
  getCompactStatusMessage,
  isOpen24Hours,
  getTotalWeeklyHours,
  formatWeeklyHours,
  calculateBusinessStatusWithTimezone,
  OperatingStatus,
  BusinessHours
} from '../operating-hours-utils'
import { WeeklyAvailability, DayAvailability } from '@/components/business-availability'

// Mock availability data for testing
const mockWeeklyAvailability: WeeklyAvailability = {
  0: { isOpen: false, openTime: '', closeTime: '' }, // Sunday - Closed
  1: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Monday
  2: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Tuesday
  3: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Wednesday
  4: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Thursday
  5: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Friday
  6: { isOpen: false, openTime: '', closeTime: '' }, // Saturday - Closed
}

const mockOvernightAvailability: WeeklyAvailability = {
  0: { isOpen: false, openTime: '', closeTime: '' },
  1: { isOpen: true, openTime: '22:00', closeTime: '02:00' }, // Overnight hours
  2: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
  3: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
  4: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
  5: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
  6: { isOpen: false, openTime: '', closeTime: '' },
}

const mock24HourAvailability: WeeklyAvailability = {
  0: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
  1: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
  2: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
  3: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
  4: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
  5: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
  6: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
}

describe('Operating Hours Utils', () => {
  describe('timeToMinutes', () => {
    it('should convert time string to minutes correctly', () => {
      expect(timeToMinutes('00:00')).toBe(0)
      expect(timeToMinutes('09:00')).toBe(540)
      expect(timeToMinutes('12:30')).toBe(750)
      expect(timeToMinutes('23:59')).toBe(1439)
    })

    it('should handle invalid input gracefully', () => {
      expect(timeToMinutes('')).toBe(0)
      expect(timeToMinutes('invalid')).toBe(0)
      expect(timeToMinutes('25:00')).toBe(1500) // Still converts but invalid time
    })
  })

  describe('minutesToTime', () => {
    it('should convert minutes to time string correctly', () => {
      expect(minutesToTime(0)).toBe('00:00')
      expect(minutesToTime(540)).toBe('09:00')
      expect(minutesToTime(750)).toBe('12:30')
      expect(minutesToTime(1439)).toBe('23:59')
    })

    it('should handle edge cases', () => {
      expect(minutesToTime(1440)).toBe('24:00') // Next day
      expect(minutesToTime(-60)).toBe('-1:00') // Negative (shouldn't happen in practice)
    })
  })

  describe('formatTime12Hour', () => {
    it('should format 24-hour time to 12-hour format', () => {
      expect(formatTime12Hour('00:00')).toBe('12:00 AM')
      expect(formatTime12Hour('09:00')).toBe('9:00 AM')
      expect(formatTime12Hour('12:00')).toBe('12:00 PM')
      expect(formatTime12Hour('15:30')).toBe('3:30 PM')
      expect(formatTime12Hour('23:59')).toBe('11:59 PM')
    })

    it('should handle invalid input gracefully', () => {
      expect(formatTime12Hour('')).toBe('')
      expect(formatTime12Hour('invalid')).toBe('')
    })
  })

  describe('isWithinBusinessHours', () => {
    const normalHours: DayAvailability = { isOpen: true, openTime: '09:00', closeTime: '17:00' }
    const overnightHours: DayAvailability = { isOpen: true, openTime: '22:00', closeTime: '02:00' }
    const closedDay: DayAvailability = { isOpen: false, openTime: '', closeTime: '' }

    it('should correctly identify normal business hours', () => {
      expect(isWithinBusinessHours(normalHours, timeToMinutes('08:59'))).toBe(false)
      expect(isWithinBusinessHours(normalHours, timeToMinutes('09:00'))).toBe(true)
      expect(isWithinBusinessHours(normalHours, timeToMinutes('12:00'))).toBe(true)
      expect(isWithinBusinessHours(normalHours, timeToMinutes('16:59'))).toBe(true)
      expect(isWithinBusinessHours(normalHours, timeToMinutes('17:00'))).toBe(false)
    })

    it('should correctly handle overnight hours', () => {
      expect(isWithinBusinessHours(overnightHours, timeToMinutes('21:59'))).toBe(false)
      expect(isWithinBusinessHours(overnightHours, timeToMinutes('22:00'))).toBe(true)
      expect(isWithinBusinessHours(overnightHours, timeToMinutes('23:30'))).toBe(true)
      expect(isWithinBusinessHours(overnightHours, timeToMinutes('01:30'))).toBe(true)
      expect(isWithinBusinessHours(overnightHours, timeToMinutes('02:00'))).toBe(false)
    })

    it('should return false for closed days', () => {
      expect(isWithinBusinessHours(closedDay, timeToMinutes('12:00'))).toBe(false)
    })
  })

  describe('calculateBusinessStatus', () => {
    it('should return correct status when open', () => {
      // Monday at 12:00 PM
      const mondayNoon = new Date(2024, 0, 1, 12, 0) // January 1, 2024 is a Monday
      const status = calculateBusinessStatus(mockWeeklyAvailability, mondayNoon)
      
      expect(status.isOpen).toBe(true)
      expect(status.message).toContain('Open now')
      expect(status.nextChange?.action).toBe('closes')
    })

    it('should return correct status when closed but has hours today', () => {
      // Monday at 8:00 AM (before opening)
      const mondayMorning = new Date(2024, 0, 1, 8, 0)
      const status = calculateBusinessStatus(mockWeeklyAvailability, mondayMorning)
      
      expect(status.isOpen).toBe(false)
      expect(status.message).toContain('Opens at')
      expect(status.nextChange?.action).toBe('opens')
    })

    it('should return correct status when closed for the day', () => {
      // Sunday (closed day)
      const sunday = new Date(2024, 0, 7, 12, 0) // January 7, 2024 is a Sunday
      const status = calculateBusinessStatus(mockWeeklyAvailability, sunday)
      
      expect(status.isOpen).toBe(false)
      expect(status.message).toBe('Closed today')
      expect(status.nextChange?.action).toBe('opens')
      expect(status.nextChange?.day).toBe('Monday')
    })

    it('should handle overnight hours correctly', () => {
      // Monday at 11:00 PM (during overnight hours)
      const mondayNight = new Date(2024, 0, 1, 23, 0)
      const status = calculateBusinessStatus(mockOvernightAvailability, mondayNight)
      
      expect(status.isOpen).toBe(true)
      expect(status.message).toContain('Open now')
    })

    it('should handle overnight hours gap correctly', () => {
      // Monday at 3:00 AM (after overnight closing)
      const mondayEarlyMorning = new Date(2024, 0, 1, 3, 0)
      const status = calculateBusinessStatus(mockOvernightAvailability, mondayEarlyMorning)
      
      expect(status.isOpen).toBe(false)
    })
  })

  describe('findNextOpenTime', () => {
    it('should find opening time later today', () => {
      // Monday at 8:00 AM
      const mondayMorning = new Date(2024, 0, 1, 8, 0)
      const nextOpen = findNextOpenTime(mockWeeklyAvailability, mondayMorning)
      
      expect(nextOpen).toEqual({
        day: 1, // Monday
        time: '09:00'
      })
    })

    it('should find next open day when today is closed', () => {
      // Sunday at 12:00 PM
      const sunday = new Date(2024, 0, 7, 12, 0)
      const nextOpen = findNextOpenTime(mockWeeklyAvailability, sunday)
      
      expect(nextOpen).toEqual({
        day: 1, // Monday
        time: '09:00'
      })
    })

    it('should find next open day when past closing time', () => {
      // Friday at 6:00 PM (after closing)
      const fridayEvening = new Date(2024, 0, 5, 18, 0)
      const nextOpen = findNextOpenTime(mockWeeklyAvailability, fridayEvening)
      
      expect(nextOpen).toEqual({
        day: 1, // Monday (next week)
        time: '09:00'
      })
    })

    it('should return null when no open days exist', () => {
      const allClosedAvailability: WeeklyAvailability = {}
      for (let i = 0; i < 7; i++) {
        allClosedAvailability[i] = { isOpen: false, openTime: '', closeTime: '' }
      }
      
      const nextOpen = findNextOpenTime(allClosedAvailability, new Date())
      expect(nextOpen).toBeNull()
    })
  })

  describe('findNextCloseTime', () => {
    it('should find closing time when currently open', () => {
      // Monday at 12:00 PM
      const mondayNoon = new Date(2024, 0, 1, 12, 0)
      const nextClose = findNextCloseTime(mockWeeklyAvailability, mondayNoon)
      
      expect(nextClose).toEqual({
        day: 1, // Monday
        time: '17:00'
      })
    })

    it('should find next closing time when currently closed', () => {
      // Sunday at 12:00 PM
      const sunday = new Date(2024, 0, 7, 12, 0)
      const nextClose = findNextCloseTime(mockWeeklyAvailability, sunday)
      
      expect(nextClose).toEqual({
        day: 1, // Monday
        time: '17:00'
      })
    })
  })

  describe('getBusinessHours', () => {
    it('should return correct business hours for open day', () => {
      // Monday at 12:00 PM
      const mondayNoon = new Date(2024, 0, 1, 12, 0)
      const hours = getBusinessHours(mockWeeklyAvailability, mondayNoon)
      
      expect(hours.today.isOpen).toBe(true)
      expect(hours.opensAt).toBe('09:00')
      expect(hours.closesAt).toBe('17:00')
      expect(hours.isCurrentlyOpen).toBe(true)
    })

    it('should return correct business hours for closed day', () => {
      // Sunday at 12:00 PM
      const sunday = new Date(2024, 0, 7, 12, 0)
      const hours = getBusinessHours(mockWeeklyAvailability, sunday)
      
      expect(hours.today.isOpen).toBe(false)
      expect(hours.isCurrentlyOpen).toBe(false)
      expect(hours.nextOpenDay).toBe(1) // Monday
      expect(hours.nextOpenTime).toBe('09:00')
    })
  })

  describe('formatOperatingHours', () => {
    it('should format open hours correctly', () => {
      const dayAvailability: DayAvailability = { isOpen: true, openTime: '09:00', closeTime: '17:00' }
      expect(formatOperatingHours(dayAvailability)).toBe('9:00 AM - 5:00 PM')
    })

    it('should format closed day correctly', () => {
      const dayAvailability: DayAvailability = { isOpen: false, openTime: '', closeTime: '' }
      expect(formatOperatingHours(dayAvailability)).toBe('Closed')
    })
  })

  describe('getCompactStatusMessage', () => {
    it('should return compact message when open', () => {
      // Monday at 12:00 PM
      const mondayNoon = new Date(2024, 0, 1, 12, 0)
      const message = getCompactStatusMessage(mockWeeklyAvailability, mondayNoon)
      
      expect(message).toContain('Open now')
      expect(message).toContain('5:00 PM')
    })

    it('should return compact message when closed', () => {
      // Sunday at 12:00 PM
      const sunday = new Date(2024, 0, 7, 12, 0)
      const message = getCompactStatusMessage(mockWeeklyAvailability, sunday)
      
      expect(message).toContain('Closed')
      expect(message).toContain('Monday')
    })
  })

  describe('isOpen24Hours', () => {
    it('should return true for 24/7 business', () => {
      expect(isOpen24Hours(mock24HourAvailability)).toBe(true)
    })

    it('should return false for normal business hours', () => {
      expect(isOpen24Hours(mockWeeklyAvailability)).toBe(false)
    })

    it('should return false when any day is closed', () => {
      const partialAvailability = { ...mock24HourAvailability }
      partialAvailability[0] = { isOpen: false, openTime: '', closeTime: '' }
      expect(isOpen24Hours(partialAvailability)).toBe(false)
    })
  })

  describe('getTotalWeeklyHours', () => {
    it('should calculate total weekly hours correctly', () => {
      // 5 days × 8 hours = 40 hours = 2400 minutes
      expect(getTotalWeeklyHours(mockWeeklyAvailability)).toBe(2400)
    })

    it('should handle overnight hours correctly', () => {
      const overnightOnly: WeeklyAvailability = {
        0: { isOpen: false, openTime: '', closeTime: '' },
        1: { isOpen: true, openTime: '22:00', closeTime: '02:00' }, // 4 hours
        2: { isOpen: false, openTime: '', closeTime: '' },
        3: { isOpen: false, openTime: '', closeTime: '' },
        4: { isOpen: false, openTime: '', closeTime: '' },
        5: { isOpen: false, openTime: '', closeTime: '' },
        6: { isOpen: false, openTime: '', closeTime: '' },
      }
      
      // 4 hours = 240 minutes
      expect(getTotalWeeklyHours(overnightOnly)).toBe(240)
    })

    it('should return 0 for all closed days', () => {
      const allClosed: WeeklyAvailability = {}
      for (let i = 0; i < 7; i++) {
        allClosed[i] = { isOpen: false, openTime: '', closeTime: '' }
      }
      
      expect(getTotalWeeklyHours(allClosed)).toBe(0)
    })
  })

  describe('formatWeeklyHours', () => {
    it('should format weekly hours correctly', () => {
      expect(formatWeeklyHours(mockWeeklyAvailability)).toBe('40 hours/week')
    })

    it('should handle hours with minutes', () => {
      const partialHours: WeeklyAvailability = {
        0: { isOpen: false, openTime: '', closeTime: '' },
        1: { isOpen: true, openTime: '09:00', closeTime: '17:30' }, // 8.5 hours
        2: { isOpen: false, openTime: '', closeTime: '' },
        3: { isOpen: false, openTime: '', closeTime: '' },
        4: { isOpen: false, openTime: '', closeTime: '' },
        5: { isOpen: false, openTime: '', closeTime: '' },
        6: { isOpen: false, openTime: '', closeTime: '' },
      }
      
      expect(formatWeeklyHours(partialHours)).toBe('8h 30m/week')
    })
  })

  describe('Edge Cases', () => {
    it('should handle missing availability data gracefully', () => {
      const incompleteAvailability: WeeklyAvailability = {
        1: { isOpen: true, openTime: '09:00', closeTime: '17:00' }
        // Missing other days
      }
      
      // Sunday (missing data)
      const sunday = new Date(2024, 0, 7, 12, 0)
      const status = calculateBusinessStatus(incompleteAvailability, sunday)
      
      expect(status.isOpen).toBe(false)
      expect(status.message).toBe('Closed today')
    })

    it('should handle midnight transitions correctly', () => {
      // Test at exactly midnight on Monday (Monday has overnight hours 22:00-02:00)
      const mondayMidnight = new Date(2024, 0, 1, 0, 0) // January 1, 2024 is a Monday
      const status = calculateBusinessStatus(mockOvernightAvailability, mondayMidnight)
      
      // At midnight on Monday, we're within Monday's overnight hours (which go from 22:00 to 02:00)
      // Since it's 00:00, we're in the early part of Monday's overnight period
      expect(status.isOpen).toBe(true)
      
      // Test at 3:00 AM on Monday (after overnight hours end)
      const mondayEarlyMorning = new Date(2024, 0, 1, 3, 0)
      const statusAfter = calculateBusinessStatus(mockOvernightAvailability, mondayEarlyMorning)
      
      // Should be closed at 3:00 AM on Monday (after 02:00 closing time)
      expect(statusAfter.isOpen).toBe(false)
    })

    it('should handle same open and close times', () => {
      const sameTimeAvailability: WeeklyAvailability = {
        0: { isOpen: false, openTime: '', closeTime: '' },
        1: { isOpen: true, openTime: '09:00', closeTime: '09:00' }, // Same time
        2: { isOpen: false, openTime: '', closeTime: '' },
        3: { isOpen: false, openTime: '', closeTime: '' },
        4: { isOpen: false, openTime: '', closeTime: '' },
        5: { isOpen: false, openTime: '', closeTime: '' },
        6: { isOpen: false, openTime: '', closeTime: '' },
      }
      
      const mondayNoon = new Date(2024, 0, 1, 12, 0)
      const status = calculateBusinessStatus(sameTimeAvailability, mondayNoon)
      
      expect(status.isOpen).toBe(false)
    })
  })

  describe('Timezone Handling', () => {
    it('should handle timezone-aware calculations', () => {
      // This test is basic since we can't easily mock timezone behavior
      const status = calculateBusinessStatusWithTimezone(mockWeeklyAvailability)
      expect(status).toHaveProperty('isOpen')
      expect(status).toHaveProperty('message')
    })

    it('should fallback to local time on invalid timezone', () => {
      const status = calculateBusinessStatusWithTimezone(mockWeeklyAvailability, 'Invalid/Timezone')
      expect(status).toHaveProperty('isOpen')
      expect(status).toHaveProperty('message')
    })
  })
})