"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { DayAvailabilityRow, DayAvailability, TimePeriod, validateDayAvailability, createDefaultDayAvailability, getDayName } from "@/components/availability/day-availability-row"

export interface WeeklyAvailability {
  [key: number]: DayAvailability // 0-6 for Sunday-Saturday
}

export interface BusinessAvailabilityProps {
  value: WeeklyAvailability
  onChange: (availability: WeeklyAvailability) => void
  disabled?: boolean
  className?: string
  showTitle?: boolean
  showDescription?: boolean
}

interface WeeklyValidationError {
  day: number
  dayName: string
  errors: Array<{
    field: 'openTime' | 'closeTime' | 'timeRange'
    message: string
  }>
}

interface BusinessValidationError {
  type: 'business_rule'
  message: string
}

// Day names in order (Sunday = 0)
const DAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
]

// Default weekly availability (Monday-Friday open, weekends closed)
const DEFAULT_WEEKLY_AVAILABILITY: WeeklyAvailability = {
  0: createDefaultDayAvailability(false), // Sunday
  1: createDefaultDayAvailability(true),  // Monday
  2: createDefaultDayAvailability(true),  // Tuesday
  3: createDefaultDayAvailability(true),  // Wednesday
  4: createDefaultDayAvailability(true),  // Thursday
  5: createDefaultDayAvailability(true),  // Friday
  6: createDefaultDayAvailability(false), // Saturday
}

export function BusinessAvailability({
  value,
  onChange,
  disabled = false,
  className,
  showTitle = true,
  showDescription = true
}: BusinessAvailabilityProps) {
  // Validation state
  const [validationErrors, setValidationErrors] = React.useState<WeeklyValidationError[]>([])
  const [businessErrors, setBusinessErrors] = React.useState<BusinessValidationError[]>([])

  // Validate all days
  const validateWeeklyAvailability = React.useCallback((availability: WeeklyAvailability): {
    dayErrors: WeeklyValidationError[]
    businessErrors: BusinessValidationError[]
  } => {
    const dayErrors: WeeklyValidationError[] = []
    const businessErrors: BusinessValidationError[] = []

    // Validate each day
    for (let day = 0; day < 7; day++) {
      const dayAvailability = availability[day]
      if (dayAvailability) {
        const errors = validateDayAvailability(dayAvailability)
        if (errors.length > 0) {
          dayErrors.push({
            day,
            dayName: getDayName(day),
            errors
          })
        }
      }
    }

    // Business rule: At least one day must be open
    const hasOpenDay = Object.values(availability).some(day => day?.isOpen)
    if (!hasOpenDay) {
      businessErrors.push({
        type: 'business_rule',
        message: 'At least one day must be open for business'
      })
    }

    return { dayErrors, businessErrors }
  }, [])

  // Update validation when availability changes
  React.useEffect(() => {
    const { dayErrors, businessErrors } = validateWeeklyAvailability(value)
    setValidationErrors(dayErrors)
    setBusinessErrors(businessErrors)
  }, [value, validateWeeklyAvailability])

  // Handle day availability change
  const handleDayChange = (day: number, dayAvailability: DayAvailability) => {
    if (disabled) return

    const newAvailability: WeeklyAvailability = {
      ...value,
      [day]: dayAvailability
    }

    onChange(newAvailability)
  }

  // Get validation errors for a specific day
  const getDayErrors = (day: number) => {
    return validationErrors.find(error => error.day === day)?.errors || []
  }

  // Check if there are any validation errors
  const hasErrors = validationErrors.length > 0 || businessErrors.length > 0

  // Get total open days count
  const openDaysCount = Object.values(value).filter(day => day?.isOpen).length

  return (
    <div className={cn(
      "w-full space-y-4",
      disabled && "opacity-50 pointer-events-none",
      className
    )}>
      {(showTitle || showDescription) && (
        <div className="space-y-2">
          {showTitle && (
            <h3 className="text-base font-medium">
              Business Hours
            </h3>
          )}
          {showDescription && (
            <p className="text-sm text-muted-foreground">
              Set your operating hours for each day of the week. You can mark days as closed or set specific opening and closing times.
            </p>
          )}
        </div>
      )}

      <div className="space-y-4">
        {/* Business rule validation errors */}
        {businessErrors.length > 0 && (
          <Alert variant="destructive">
            <AlertDescription>
              <ul className="space-y-1">
                {businessErrors.map((error, index) => (
                  <li key={index} className="text-sm">
                    {error.message}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}

        {/* Responsive grid layout for days */}
        <div className={cn(
          "grid gap-4",
          // Desktop: 2 columns for better space usage
          "lg:grid-cols-2",
          // Tablet: 2 columns on larger tablets, 1 on smaller
          "md:grid-cols-2 sm:grid-cols-1",
          // Mobile: always single column
          "grid-cols-1"
        )}>
          {DAY_NAMES.map((dayName, day) => {
            const dayAvailability = value[day] || createDefaultDayAvailability(false)
            const dayErrors = getDayErrors(day)
            
            return (
              <DayAvailabilityRow
                key={day}
                day={day}
                dayName={dayName}
                availability={dayAvailability}
                onChange={(newAvailability) => handleDayChange(day, newAvailability)}
                disabled={disabled}
                className={cn(
                  // Add subtle hover effect
                  "transition-all duration-200 hover:shadow-sm",
                  // Highlight days with errors
                  dayErrors.length > 0 && "ring-1 ring-destructive/20"
                )}
              />
            )
          })}
        </div>

        {/* Summary information */}
        {!hasErrors && openDaysCount > 0 && (
          <div className="mt-3 p-3 rounded-lg bg-muted/50 border border-muted">
            <p className="text-sm text-muted-foreground text-center">
              Your business will be open {openDaysCount} day{openDaysCount !== 1 ? 's' : ''} per week
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

// Utility function to create default weekly availability
export function createDefaultWeeklyAvailability(): WeeklyAvailability {
  return { ...DEFAULT_WEEKLY_AVAILABILITY }
}

// Utility function to validate weekly availability
export function validateWeeklyAvailability(availability: WeeklyAvailability): {
  isValid: boolean
  dayErrors: WeeklyValidationError[]
  businessErrors: BusinessValidationError[]
} {
  const dayErrors: WeeklyValidationError[] = []
  const businessErrors: BusinessValidationError[] = []

  // Validate each day
  for (let day = 0; day < 7; day++) {
    const dayAvailability = availability[day]
    if (dayAvailability) {
      const errors = validateDayAvailability(dayAvailability)
      if (errors.length > 0) {
        dayErrors.push({
          day,
          dayName: getDayName(day),
          errors
        })
      }
    }
  }

  // Business rule: At least one day must be open
  const hasOpenDay = Object.values(availability).some(day => day?.isOpen)
  if (!hasOpenDay) {
    businessErrors.push({
      type: 'business_rule',
      message: 'At least one day must be open for business'
    })
  }

  return {
    isValid: dayErrors.length === 0 && businessErrors.length === 0,
    dayErrors,
    businessErrors
  }
}

// Utility function to ensure time is in HH:MM format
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

// Utility function to convert weekly availability to API format
export function weeklyAvailabilityToApiFormat(availability: WeeklyAvailability) {
  const result = Object.entries(availability).map(([day, dayAvailability]) => {
    if (!dayAvailability.isOpen) {
      return {
        dayOfWeek: parseInt(day),
        isClosed: true,
      };
    }

    // Check if using new periods format or legacy format
    if (dayAvailability.periods && dayAvailability.periods.length > 0) {
      // New format with multiple periods
      const formattedPeriods = dayAvailability.periods.map(period => ({
        openTime: formatTimeToHHMM(period.openTime),
        closeTime: formatTimeToHHMM(period.closeTime),
      }));

      return {
        dayOfWeek: parseInt(day),
        isClosed: false,
        periods: formattedPeriods,
        // For backward compatibility, include first period's times
        openTime: formattedPeriods[0]?.openTime,
        closeTime: formattedPeriods[formattedPeriods.length - 1]?.closeTime,
      };
    } else {
      // Legacy format with single openTime/closeTime
      const openTime = formatTimeToHHMM(dayAvailability.openTime);
      const closeTime = formatTimeToHHMM(dayAvailability.closeTime);

      return {
        dayOfWeek: parseInt(day),
        isClosed: false,
        openTime,
        closeTime,
        // Create a single period for the legacy format
        periods: [{
          openTime,
          closeTime,
        }],
      };
    }
  });

  console.log('Final API format data:', result);
  return result;
}

// Utility function to convert API format to weekly availability
export function apiFormatToWeeklyAvailability(apiData: Array<{
  dayOfWeek: number
  isClosed: boolean
  openTime?: string | null
  closeTime?: string | null
  periods?: Array<{
    openTime: string
    closeTime: string
    spansMidnight?: boolean
  }>
}>): WeeklyAvailability {
  const availability: WeeklyAvailability = {}

  // Initialize all days with default closed state
  for (let day = 0; day < 7; day++) {
    availability[day] = createDefaultDayAvailability(false)
  }

  // Update with API data
  apiData.forEach(item => {
    const isOpen = !item.isClosed

    if (isOpen) {
      // Check if API data includes periods
      if (item.periods && item.periods.length > 0) {
        // New format with periods
        availability[item.dayOfWeek] = {
          isOpen: true,
          // Keep legacy fields for backward compatibility (use first and last period)
          openTime: formatTimeToHHMM(item.periods[0].openTime) || '09:00',
          closeTime: formatTimeToHHMM(item.periods[item.periods.length - 1].closeTime) || '17:00',
          // Include all periods
          periods: item.periods.map(period => ({
            openTime: formatTimeToHHMM(period.openTime) || '09:00',
            closeTime: formatTimeToHHMM(period.closeTime) || '17:00',
          })),
        }
      } else {
        // Legacy format
        availability[item.dayOfWeek] = {
          isOpen: true,
          openTime: formatTimeToHHMM(item.openTime || '09:00') || '09:00',
          closeTime: formatTimeToHHMM(item.closeTime || '17:00') || '17:00',
        }
      }
    } else {
      availability[item.dayOfWeek] = createDefaultDayAvailability(false)
    }
  })

  return availability
}

// Export types for use in other components
export type {
  WeeklyValidationError,
  BusinessValidationError
}