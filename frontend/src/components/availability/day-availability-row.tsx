"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { TimePicker, compareTimes } from "@/components/ui/time-picker"
import { Plus, X, Clock } from "lucide-react"

export interface TimePeriod {
  openTime: string // HH:MM format (24-hour)
  closeTime: string // HH:MM format (24-hour)
}

export interface DayAvailability {
  isOpen: boolean
  openTime: string // HH:MM format (24-hour) - legacy, kept for backward compatibility
  closeTime: string // HH:MM format (24-hour) - legacy, kept for backward compatibility
  periods?: TimePeriod[] // New field for multiple time periods
}

export interface DayAvailabilityRowProps {
  day: number // 0-6 (Sunday-Saturday)
  dayName: string
  availability: DayAvailability
  onChange: (availability: DayAvailability) => void
  disabled?: boolean
  className?: string
}

interface ValidationError {
  field: 'openTime' | 'closeTime' | 'timeRange'
  message: string
}

// Day names for reference
const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
]

// Default hours when toggling from closed to open
const DEFAULT_OPEN_TIME = '09:00'
const DEFAULT_CLOSE_TIME = '17:00'

export function DayAvailabilityRow({
  day,
  dayName,
  availability,
  onChange,
  disabled = false,
  className
}: DayAvailabilityRowProps) {
  // Validation state - track errors per period
  const [validationErrors, setValidationErrors] = React.useState<ValidationError[]>([])
  const [periodCrossMidnightWarnings, setPeriodCrossMidnightWarnings] = React.useState<boolean[]>([])

  // Helper to check if a period appears to cross midnight (invalid)
  const checkCrossMidnight = React.useCallback((openTime: string, closeTime: string): boolean => {
    if (!openTime || !closeTime) return false

    // 00:00 -> 00:00 is valid (24-hour operation)
    if (openTime === '00:00' && closeTime === '00:00') return false

    // 00:00 as close time is valid (end of day)
    if (closeTime === '00:00' || closeTime === '0:00') return false

    // Check if close time appears to be earlier than open time (cross-midnight)
    return compareTimes(openTime, closeTime) >= 0
  }, [])

  // Validate time range
  const validateTimeRange = React.useCallback((openTime: string, closeTime: string): ValidationError[] => {
    const errors: ValidationError[] = []

    if (!openTime && availability.isOpen) {
      errors.push({
        field: 'openTime',
        message: 'Open time is required when day is open'
      })
    }

    if (!closeTime && availability.isOpen) {
      errors.push({
        field: 'closeTime',
        message: 'Close time is required when day is open'
      })
    }

    if (openTime && closeTime && availability.isOpen) {
      // Allow 00:00 -> 00:00 as special case (24-hour operation)
      if (openTime === '00:00' && closeTime === '00:00') {
        return errors // Valid case
      }

      // Only error if times are exactly the same (except 00:00 -> 00:00)
      if (openTime === closeTime) {
        errors.push({
          field: 'timeRange',
          message: 'Open and close times cannot be the same'
        })
      }
    }

    return errors
  }, [availability.isOpen, checkCrossMidnight])

  // Update validation when availability changes
  React.useEffect(() => {
    if (availability.isOpen) {
      const periods = availability.periods || []

      // Check each period for cross-midnight warnings
      const warnings = periods.map(period =>
        checkCrossMidnight(period.openTime, period.closeTime)
      )
      setPeriodCrossMidnightWarnings(warnings)

      // Validate first period for backward compatibility
      if (periods.length > 0) {
        const errors = validateTimeRange(periods[0].openTime, periods[0].closeTime)
        setValidationErrors(errors)
      } else {
        const errors = validateTimeRange(availability.openTime, availability.closeTime)
        setValidationErrors(errors)
      }
    } else {
      setValidationErrors([])
      setPeriodCrossMidnightWarnings([])
    }
  }, [availability, validateTimeRange, checkCrossMidnight])

  // Initialize periods from legacy format if needed
  React.useEffect(() => {
    if (availability.isOpen && !availability.periods && availability.openTime && availability.closeTime) {
      // Convert legacy format to periods on first render
      const newAvailability: DayAvailability = {
        ...availability,
        periods: [{
          openTime: availability.openTime,
          closeTime: availability.closeTime,
        }],
      }
      onChange(newAvailability)
    }
  }, []) // Only run once on mount

  // Handle toggle between open/closed
  const handleToggle = () => {
    if (disabled) return

    const newIsOpen = !availability.isOpen
    const newAvailability: DayAvailability = {
      isOpen: newIsOpen,
      openTime: newIsOpen ? (availability.openTime || DEFAULT_OPEN_TIME) : availability.openTime,
      closeTime: newIsOpen ? (availability.closeTime || DEFAULT_CLOSE_TIME) : availability.closeTime,
      periods: newIsOpen ? [{
        openTime: availability.openTime || DEFAULT_OPEN_TIME,
        closeTime: availability.closeTime || DEFAULT_CLOSE_TIME,
      }] : [],
    }

    onChange(newAvailability)
  }

  // Handle period time change
  const handlePeriodTimeChange = (periodIndex: number, field: 'openTime' | 'closeTime', time: string) => {
    if (disabled) return

    const periods = availability.periods || []
    const updatedPeriods = [...periods]
    updatedPeriods[periodIndex] = {
      ...updatedPeriods[periodIndex],
      [field]: time,
    }

    const newAvailability: DayAvailability = {
      ...availability,
      periods: updatedPeriods,
      // Update legacy fields for backward compatibility
      openTime: updatedPeriods[0]?.openTime || availability.openTime,
      closeTime: updatedPeriods[updatedPeriods.length - 1]?.closeTime || availability.closeTime,
    }

    onChange(newAvailability)
  }

  // Add new period
  const handleAddPeriod = () => {
    if (disabled) return

    const periods = availability.periods || []
    const lastPeriod = periods[periods.length - 1]

    // Default new period starts 2 hours after last period closes
    let newOpenTime = DEFAULT_OPEN_TIME
    if (lastPeriod) {
      const [hours, minutes] = lastPeriod.closeTime.split(':').map(Number)
      const newHour = (hours + 2) % 24
      newOpenTime = `${String(newHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
    }

    const newPeriod: TimePeriod = {
      openTime: newOpenTime,
      closeTime: DEFAULT_CLOSE_TIME,
    }

    const updatedPeriods = [...periods, newPeriod]
    const newAvailability: DayAvailability = {
      ...availability,
      periods: updatedPeriods,
      closeTime: newPeriod.closeTime, // Update legacy field
    }

    onChange(newAvailability)
  }

  // Remove period
  const handleRemovePeriod = (periodIndex: number) => {
    if (disabled) return

    const periods = availability.periods || []
    if (periods.length <= 1) return // Must have at least one period

    const updatedPeriods = periods.filter((_, index) => index !== periodIndex)
    const newAvailability: DayAvailability = {
      ...availability,
      periods: updatedPeriods,
      // Update legacy fields
      openTime: updatedPeriods[0]?.openTime || availability.openTime,
      closeTime: updatedPeriods[updatedPeriods.length - 1]?.closeTime || availability.closeTime,
    }

    onChange(newAvailability)
  }

  // Get error message for a specific field
  const getFieldError = (field: ValidationError['field']) => {
    return validationErrors.find(error => error.field === field)?.message
  }

  // Check if there are any validation errors
  const hasErrors = validationErrors.length > 0

  return (
    <div className={cn(
      "space-y-3 p-4 rounded-lg border",
      hasErrors ? "border-destructive/50 bg-destructive/5" : "border-border bg-card",
      disabled && "opacity-50 pointer-events-none",
      className
    )}>
      {/* Day name and toggle */}
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium text-foreground">
          {dayName}
        </Label>
        
        <Button
          type="button"
          variant={availability.isOpen ? "default" : "outline"}
          size="sm"
          onClick={handleToggle}
          disabled={disabled}
          className={cn(
            "min-w-[80px] transition-colors",
            availability.isOpen 
              ? "bg-primary text-primary-foreground hover:bg-primary/90" 
              : "text-muted-foreground hover:text-foreground hover:bg-muted"
          )}
          aria-label={`Toggle ${dayName} ${availability.isOpen ? 'closed' : 'open'}`}
        >
          {availability.isOpen ? 'Open' : 'Closed'}
        </Button>
      </div>

      {/* Time periods - only show when open */}
      {availability.isOpen && (
        <div className="space-y-3">
          {/* Render each period sorted by start time */}
          {(availability.periods || [])
            .map((period, originalIndex) => ({ period, originalIndex }))
            .sort((a, b) => compareTimes(a.period.openTime, b.period.openTime))
            .map(({ period, originalIndex }, displayIndex) => (
            <div key={originalIndex} className="space-y-2">
              {/* Period header with remove button */}
              {(availability.periods?.length || 0) > 1 && (
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Period {displayIndex + 1}
                  </Label>
                  {(availability.periods?.length || 0) > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleRemovePeriod(originalIndex)}
                      disabled={disabled}
                      className="h-6 w-6 p-0 hover:bg-destructive/10 hover:text-destructive"
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )}

              {/* Time pickers for this period */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Open time */}
                <div className="space-y-1">
                  <Label
                    htmlFor={`open-time-${day}-${originalIndex}`}
                    className="text-xs text-muted-foreground"
                  >
                    Opens at
                  </Label>
                  <TimePicker
                    value={period.openTime}
                    onChange={(time) => handlePeriodTimeChange(originalIndex, 'openTime', time)}
                    disabled={disabled}
                    placeholder="Select opening time"
                    interval={30}
                    className={cn(
                      getFieldError('openTime') && "border-destructive focus:border-destructive"
                    )}
                    size="sm"
                  />
                </div>

                {/* Close time */}
                <div className="space-y-1">
                  <Label
                    htmlFor={`close-time-${day}-${originalIndex}`}
                    className="text-xs text-muted-foreground"
                  >
                    Closes at
                  </Label>
                  <TimePicker
                    value={period.closeTime}
                    onChange={(time) => handlePeriodTimeChange(originalIndex, 'closeTime', time)}
                    disabled={disabled}
                    placeholder="Select closing time"
                    interval={30}
                    className={cn(
                      getFieldError('closeTime') && "border-destructive focus:border-destructive"
                    )}
                    size="sm"
                  />
                </div>
              </div>

              {/* Cross-midnight warning for this specific period */}
              {periodCrossMidnightWarnings[originalIndex] && (
                <div className="flex items-start gap-2 p-3 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                  <div className="flex-shrink-0 mt-0.5">
                    <svg className="h-4 w-4 text-amber-600 dark:text-amber-400" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                      Cross-midnight hours not allowed
                    </p>
                    <p className="text-xs text-amber-700 dark:text-amber-400 mt-1">
                      Close time must be later than open time on the same day. Use 12:00 AM (midnight) to close at end of day, or split into multiple periods for late-night hours.
                    </p>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Add period button */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddPeriod}
            disabled={disabled}
            className="w-full border-dashed hover:bg-muted"
          >
            <Plus className="h-3 w-3 mr-1" />
            Add another time period
          </Button>

          {/* Explanation text */}
          {(availability.periods?.length || 0) > 1 && (
            <p className="text-xs text-muted-foreground">
              Multiple periods allow split hours (e.g., 8AM-3PM and 6PM-12AM)
            </p>
          )}

          {/* Time range validation error */}
          {getFieldError('timeRange') && (
            <div className="flex items-center gap-2 p-2 rounded-md bg-destructive/10 border border-destructive/20">
              <div className="h-4 w-4 rounded-full bg-destructive flex items-center justify-center">
                <span className="text-xs text-destructive-foreground font-bold">!</span>
              </div>
              <p className="text-xs text-destructive font-medium">
                {getFieldError('timeRange')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Closed state message */}
      {!availability.isOpen && (
        <div className="text-center py-2">
          <p className="text-sm text-muted-foreground">
            Closed on {dayName}
          </p>
        </div>
      )}
    </div>
  )
}

// Utility function to get day name from day number
export function getDayName(day: number): string {
  return DAY_NAMES[day] || 'Unknown'
}

// Utility function to create default availability for a day
export function createDefaultDayAvailability(isOpen: boolean = true): DayAvailability {
  return {
    isOpen,
    openTime: isOpen ? DEFAULT_OPEN_TIME : '',
    closeTime: isOpen ? DEFAULT_CLOSE_TIME : '',
    periods: isOpen ? [{
      openTime: DEFAULT_OPEN_TIME,
      closeTime: DEFAULT_CLOSE_TIME
    }] : []
  }
}

// Utility function to validate a single day's availability (supports cross-midnight)
export function validateDayAvailability(availability: DayAvailability): ValidationError[] {
  const errors: ValidationError[] = []

  if (availability.isOpen) {
    // Check if using periods or legacy format
    if (availability.periods && availability.periods.length > 0) {
      // Validate each period
      availability.periods.forEach((period, index) => {
        if (!period.openTime) {
          errors.push({
            field: 'openTime',
            message: `Period ${index + 1}: Open time is required`
          })
        }
        if (!period.closeTime) {
          errors.push({
            field: 'closeTime',
            message: `Period ${index + 1}: Close time is required`
          })
        }
        // Allow 00:00 -> 00:00 as special case (24-hour operation)
        if (period.openTime === '00:00' && period.closeTime === '00:00') {
          return // Valid case
        }
        if (period.openTime && period.closeTime && period.openTime === period.closeTime) {
          errors.push({
            field: 'timeRange',
            message: `Period ${index + 1}: Open and close times cannot be the same`
          })
        }
      })
    } else {
      // Legacy format validation
      if (!availability.openTime) {
        errors.push({
          field: 'openTime',
          message: 'Open time is required when day is open'
        })
      }

      if (!availability.closeTime) {
        errors.push({
          field: 'closeTime',
          message: 'Close time is required when day is open'
        })
      }

      // Allow 00:00 -> 00:00 as special case (24-hour operation)
      if (availability.openTime === '00:00' && availability.closeTime === '00:00') {
        return errors // Valid case
      }

      if (availability.openTime && availability.closeTime && availability.openTime === availability.closeTime) {
        errors.push({
          field: 'timeRange',
          message: 'Open and close times cannot be the same'
        })
      }
    }
  }

  return errors
}