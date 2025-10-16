"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export interface TimePickerProps {
  value?: string // HH:MM format (24-hour)
  onChange: (time: string) => void
  disabled?: boolean
  placeholder?: string
  minTime?: string // HH:MM format
  maxTime?: string // HH:MM format
  interval?: number // minutes (default: 15)
  className?: string
  size?: "sm" | "default"
  format?: "12" | "24" // display format (default: 12)
}

interface TimeOption {
  value: string // HH:MM (24-hour format)
  label: string // Display label (12 or 24 hour based on format)
  hour: number
  minute: number
}

// Generate time options with specified interval
function generateTimeOptions(interval: number = 15): TimeOption[] {
  const options: TimeOption[] = []
  
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += interval) {
      const value = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
      
      // Create display label for 12-hour format
      const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour
      const ampm = hour < 12 ? 'AM' : 'PM'
      const minuteStr = minute.toString().padStart(2, '0')
      const label12 = `${displayHour}:${minuteStr} ${ampm}`
      
      // Create display label for 24-hour format (not used in initial generation)
      // const label24 = value
      
      options.push({
        value,
        label: label12, // Default to 12-hour format
        hour,
        minute
      })
    }
  }
  
  return options
}

// Filter options based on min/max time constraints
function filterTimeOptions(
  options: TimeOption[],
  minTime?: string,
  maxTime?: string
): TimeOption[] {
  if (!minTime && !maxTime) return options
  
  return options.filter(option => {
    const optionMinutes = option.hour * 60 + option.minute
    
    if (minTime) {
      const [minHour, minMinute] = minTime.split(':').map(Number)
      const minMinutes = minHour * 60 + minMinute
      if (optionMinutes < minMinutes) return false
    }
    
    if (maxTime) {
      const [maxHour, maxMinute] = maxTime.split(':').map(Number)
      const maxMinutes = maxHour * 60 + maxMinute
      if (optionMinutes > maxMinutes) return false
    }
    
    return true
  })
}

// Format display label based on format preference
function formatDisplayLabel(option: TimeOption, format: "12" | "24"): string {
  if (format === "24") {
    return option.value
  }
  
  // 12-hour format
  const displayHour = option.hour === 0 ? 12 : option.hour > 12 ? option.hour - 12 : option.hour
  const ampm = option.hour < 12 ? 'AM' : 'PM'
  const minuteStr = option.minute.toString().padStart(2, '0')
  return `${displayHour}:${minuteStr} ${ampm}`
}

export function TimePicker({
  value,
  onChange,
  disabled = false,
  placeholder = "Select time",
  minTime,
  maxTime,
  interval = 15,
  className,
  size = "default",
  format = "12"
}: TimePickerProps) {
  // Generate and filter time options
  const allOptions = React.useMemo(() => generateTimeOptions(interval), [interval])
  const filteredOptions = React.useMemo(
    () => filterTimeOptions(allOptions, minTime, maxTime),
    [allOptions, minTime, maxTime]
  )
  
  // Format options for display
  const displayOptions = React.useMemo(
    () => filteredOptions.map(option => ({
      ...option,
      label: formatDisplayLabel(option, format)
    })),
    [filteredOptions, format]
  )
  
  // Find current selection for display
  const selectedOption = React.useMemo(
    () => value ? displayOptions.find(option => option.value === value) : undefined,
    [value, displayOptions]
  )
  
  const handleValueChange = (selectedValue: string) => {
    onChange(selectedValue)
  }
  
  return (
    <Select
      value={value || ""}
      onValueChange={handleValueChange}
      disabled={disabled}
    >
      <SelectTrigger 
        className={cn(
          "w-full min-w-[120px]",
          // Touch-friendly sizing for mobile
          "touch-manipulation",
          // Ensure proper height for touch targets
          size === "sm" ? "h-8" : "h-9",
          className
        )}
        size={size}
        aria-label="Select time"
      >
        <SelectValue 
          placeholder={placeholder}
        >
          {selectedOption?.label}
        </SelectValue>
      </SelectTrigger>
      <SelectContent 
        className={cn(
          // Optimize for scrolling on mobile
          "max-h-[200px] overflow-y-auto",
          // Touch-friendly spacing
          "touch-manipulation"
        )}
        position="popper"
        sideOffset={4}
      >
        {displayOptions.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className={cn(
              // Touch-friendly item height
              "min-h-[36px] py-2",
              // Ensure good contrast for accessibility
              "focus:bg-accent focus:text-accent-foreground",
              // Touch-friendly cursor
              "cursor-pointer touch-manipulation"
            )}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// Utility function to validate time format
export function isValidTimeFormat(time: string): boolean {
  const timeRegex = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/
  return timeRegex.test(time)
}

// Utility function to convert 12-hour format to 24-hour format
export function convertTo24Hour(time12: string): string {
  const [time, modifier] = time12.split(' ')
  const [hoursStr, minutesStr] = time.split(':')
  let hours = Number(hoursStr)
  const minutes = Number(minutesStr)
  
  if (modifier === 'PM' && hours !== 12) {
    hours += 12
  } else if (modifier === 'AM' && hours === 12) {
    hours = 0
  }
  
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
}

// Utility function to convert 24-hour format to 12-hour format
export function convertTo12Hour(time24: string): string {
  const [hours, minutes] = time24.split(':').map(Number)
  const displayHour = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours
  const ampm = hours < 12 ? 'AM' : 'PM'
  return `${displayHour}:${minutes.toString().padStart(2, '0')} ${ampm}`
}

// Utility function to compare times (returns -1, 0, or 1)
export function compareTimes(time1: string, time2: string): number {
  const [h1, m1] = time1.split(':').map(Number)
  const [h2, m2] = time2.split(':').map(Number)
  
  const minutes1 = h1 * 60 + m1
  const minutes2 = h2 * 60 + m2
  
  return minutes1 < minutes2 ? -1 : minutes1 > minutes2 ? 1 : 0
}