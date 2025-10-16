"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Clock, Calendar } from "lucide-react"
import { 
  calculateBusinessStatus, 
  formatOperatingHours, 
  getCompactStatusMessage,
  OperatingStatus 
} from "@/lib/operating-hours-utils"
import { WeeklyAvailability } from "@/components/business/business-availability"

export interface OperatingHoursDisplayProps {
  availability: WeeklyAvailability
  timeZone?: string
  compact?: boolean
  showCurrentStatus?: boolean
  className?: string
  updateInterval?: number // milliseconds, default 60000 (1 minute)
  translations?: {
    hoursNotAvailable: string
    loading: string
    openNow: string
    closed: string
    statusUnavailable: string
    opens: string
    closes: string
    at: string
    today: string
    closedAllDay: string
    days: {
      sun: string
      mon: string
      tue: string
      wed: string
      thu: string
      fri: string
      sat: string
    }
  }
}

// Helper function to translate English day names to the selected language
function translateDayName(
  englishDayName: string,
  translations: OperatingHoursDisplayProps['translations']
): string {
  if (!translations) return englishDayName

  const dayMap: Record<string, string> = {
    'Sunday': translations.days.sun,
    'Monday': translations.days.mon,
    'Tuesday': translations.days.tue,
    'Wednesday': translations.days.wed,
    'Thursday': translations.days.thu,
    'Friday': translations.days.fri,
    'Saturday': translations.days.sat
  }

  return dayMap[englishDayName] || englishDayName
}

export function OperatingHoursDisplay({
  availability,
  timeZone,
  compact = false,
  showCurrentStatus = true,
  className,
  updateInterval = 60000,
  translations
}: OperatingHoursDisplayProps) {
  // Default English translations
  const t = translations || {
    hoursNotAvailable: "Hours not available",
    loading: "Loading...",
    openNow: "Open Now",
    closed: "Closed",
    statusUnavailable: "Status unavailable",
    opens: "Opens",
    closes: "Closes",
    at: "at",
    today: "Today",
    closedAllDay: "Closed",
    days: {
      sun: "Sun",
      mon: "Mon",
      tue: "Tue",
      wed: "Wed",
      thu: "Thu",
      fri: "Fri",
      sat: "Sat"
    }
  };
  const [currentStatus, setCurrentStatus] = React.useState<OperatingStatus | null>(null)
  const [currentTime, setCurrentTime] = React.useState<Date>(new Date())

  // Update current status and time
  const updateStatus = React.useCallback(() => {
    const now = new Date()
    setCurrentTime(now)
    
    try {
      const status = calculateBusinessStatus(availability, now)
      setCurrentStatus(status)
    } catch (error) {
      console.error('Error calculating business status:', error)
      setCurrentStatus({
        isOpen: false,
        message: t.statusUnavailable,
        nextChange: undefined
      })
    }
  }, [availability])

  // Set up real-time updates
  React.useEffect(() => {
    updateStatus()
    
    const interval = setInterval(updateStatus, updateInterval)
    
    return () => clearInterval(interval)
  }, [updateStatus, updateInterval])

  // Handle empty availability data
  if (!availability || Object.keys(availability).length === 0) {
    return (
      <div className={cn("text-sm text-muted-foreground", className)}>
        {t.hoursNotAvailable}
      </div>
    )
  }

  if (!currentStatus) {
    return (
      <div className={cn("text-sm text-muted-foreground", className)}>
        {t.loading}
      </div>
    )
  }

  // Compact mode for business cards
  if (compact) {
    return (
      <div className={cn("flex items-center gap-2 text-sm", className)}>
        <Clock className="h-3 w-3 text-muted-foreground" />
        <span className={cn(
          "font-medium",
          currentStatus.isOpen 
            ? "text-green-600 dark:text-green-400" 
            : "text-muted-foreground"
        )}>
          {getCompactStatusMessage(availability, currentTime)}
        </span>
      </div>
    )
  }

  // Full display mode
  return (
    <div className={cn("space-y-3", className)}>
      {/* Current Status and Next Change - Flex Layout */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Next Change Information - Shows First */}
        {currentStatus.nextChange && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>
              {currentStatus.nextChange.action === 'opens' ? t.opens : t.closes}
              {currentStatus.nextChange.day && ` ${translateDayName(currentStatus.nextChange.day, t)}`} {t.at} {currentStatus.nextChange.time}
            </span>
          </div>
        )}

        {/* Current Status - Shows After */}
        {showCurrentStatus && (
          <Badge
            variant={currentStatus.isOpen ? "default" : "secondary"}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1",
              currentStatus.isOpen
                ? "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400 border-green-200 dark:border-green-800"
                : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700"
            )}
          >
            <Clock className="h-4 w-4" />
            {currentStatus.isOpen ? t.openNow : t.closed}
          </Badge>
        )}
      </div>

      {/* Weekly Hours Summary (optional) */}
      <div className="grid grid-cols-1 gap-1 text-xs">
        {Object.entries(availability).map(([dayNum, dayAvailability]) => {
          const dayIndex = parseInt(dayNum)
          const dayName = [t.days.sun, t.days.mon, t.days.tue, t.days.wed, t.days.thu, t.days.fri, t.days.sat][dayIndex]
          const isToday = dayIndex === currentTime.getDay()

          // Format hours with translation
          const hoursDisplay = !dayAvailability.isOpen
            ? t.closedAllDay
            : formatOperatingHours(dayAvailability)

          return (
            <div
              key={dayNum}
              className={cn(
                "flex justify-between items-center py-1 px-2 rounded",
                isToday && "bg-muted/50 font-medium"
              )}
            >
              <span className={cn(
                "text-muted-foreground",
                isToday && "text-foreground"
              )}>
                {dayName}
              </span>
              <span className={cn(
                "text-muted-foreground",
                isToday && "text-foreground"
              )}>
                {hoursDisplay}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// Utility component for just showing today's hours
export function TodayHours({
  availability,
  timeZone,
  className,
  translations
}: Pick<OperatingHoursDisplayProps, 'availability' | 'timeZone' | 'className' | 'translations'>) {
  const t = translations || {
    hoursNotAvailable: "Hours not available",
    today: "Today"
  };

  const today = new Date().getDay()
  const todayAvailability = availability[today]

  if (!todayAvailability) {
    return (
      <div className={cn("text-sm text-muted-foreground", className)}>
        {t.hoursNotAvailable}
      </div>
    )
  }

  return (
    <div className={cn("flex items-center gap-2 text-sm", className)}>
      <Clock className="h-3 w-3 text-muted-foreground" />
      <span className="text-muted-foreground">
        {t.today}: {formatOperatingHours(todayAvailability)}
      </span>
    </div>
  )
}

// Utility component for showing just the open/closed status
export function BusinessStatus({
  availability,
  timeZone,
  className,
  showNextChange = true,
  translations
}: Pick<OperatingHoursDisplayProps, 'availability' | 'timeZone' | 'className' | 'translations'> & {
  showNextChange?: boolean
}) {
  const t = translations || {
    loading: "Loading...",
    openNow: "Open",
    closed: "Closed",
    statusUnavailable: "Status unavailable",
    opens: "Opens",
    closes: "Closes",
    at: "at"
  };

  const [status, setStatus] = React.useState<OperatingStatus | null>(null)

  React.useEffect(() => {
    const updateStatus = () => {
      try {
        const currentStatus = calculateBusinessStatus(availability, new Date())
        setStatus(currentStatus)
      } catch (error) {
        console.error('Error calculating business status:', error)
        setStatus({
          isOpen: false,
          message: t.statusUnavailable,
          nextChange: undefined
        })
      }
    }

    updateStatus()
    const interval = setInterval(updateStatus, 60000) // Update every minute

    return () => clearInterval(interval)
  }, [availability, t.statusUnavailable])

  if (!status) {
    return (
      <div className={cn("text-sm text-muted-foreground", className)}>
        {t.loading}
      </div>
    )
  }

  return (
    <div className={cn("space-y-1", className)}>
      <Badge
        variant={status.isOpen ? "default" : "secondary"}
        className={cn(
          "flex items-center gap-1.5 w-fit",
          status.isOpen
            ? "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400 border-green-200 dark:border-green-800"
            : "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700"
        )}
      >
        <Clock className="h-3 w-3" />
        {status.isOpen ? t.openNow : t.closed}
      </Badge>

      {showNextChange && status.nextChange && (
        <div className="text-xs text-muted-foreground">
          {status.nextChange.action === 'opens' ? t.opens : t.closes}
          {status.nextChange.day && ` ${translateDayName(status.nextChange.day, translations)}`} {t.at} {status.nextChange.time}
        </div>
      )}
    </div>
  )
}

export default OperatingHoursDisplay