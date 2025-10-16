"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Calendar, Clock, AlertCircle, CalendarDays } from "lucide-react";
import { Service, TimeSlot, HourlySlotGroup } from "@/lib/api";
import { BookingCreationModal } from "@/components/booking/booking-creation-modal";
import { HourlySlotGroup as HourlySlotGroupComponent } from "@/components/booking/hourly-slot-group";
import { formatDateForInput, parseDateFromInput, isSameDay } from "@/lib/date-utils";
import { useTimeZone } from "@/contexts/timezone-context";

interface TimeSlotGridProps {
  service: Service;
  selectedDate: Date;
  availableSlots: TimeSlot[];
  unavailableSlots: TimeSlot[];
  hourlyGroups: HourlySlotGroup[];
  onDateChange: (date: Date) => void;
  onBookingCreated: (booking: unknown) => void;
  isLoading?: boolean;
  error?: string | null;
  isRefreshing?: boolean; // New prop for real-time refresh state
}

function TimeSlotGridEmpty({ selectedDate }: { selectedDate: Date }) {
  const { formatTime } = useTimeZone();
  
  const formatDate = (date: Date): string => {
    return formatTime(date, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getDayName = (date: Date): string => {
    return formatTime(date, { weekday: 'long' });
  };

  return (
    <div className="text-center py-12">
      <div className="flex justify-center mb-4">
        <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center">
          <CalendarDays className="h-8 w-8 text-muted-foreground" />
        </div>
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">
        No Available Slots
      </h3>
      <p className="text-muted-foreground max-w-md mx-auto mb-4">
        There are no available time slots for {formatDate(selectedDate)}.
      </p>
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 max-w-md mx-auto">
        <h4 className="font-medium text-blue-900 mb-2">Possible reasons:</h4>
        <ul className="text-sm text-blue-800 text-left space-y-1">
          <li>• No business hours configured for {getDayName(selectedDate)}s</li>
          <li>• All slots are fully booked</li>
          <li>• Business is closed on this date</li>
        </ul>
        <p className="text-xs text-blue-700 mt-3">
          Try selecting a different date or contact your administrator to set up business hours.
        </p>
      </div>
    </div>
  );
}

function TimeSlotGridError({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <div className="text-center py-12">
      <div className="flex justify-center mb-4">
        <div className="h-16 w-16 bg-red-100 rounded-full flex items-center justify-center">
          <AlertCircle className="h-8 w-8 text-red-600" />
        </div>
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">
        Failed to Load Slots
      </h3>
      <p className="text-muted-foreground max-w-md mx-auto mb-4">
        {error}
      </p>
      {onRetry && (
        <Button onClick={onRetry} variant="outline">
          Try Again
        </Button>
      )}
    </div>
  );
}

export function TimeSlotGrid({
  service,
  selectedDate,
  availableSlots,
  unavailableSlots,
  hourlyGroups,
  onDateChange,
  onBookingCreated,
  isLoading = false,
  error = null,
  isRefreshing = false
}: TimeSlotGridProps) {
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  // State to force re-filtering every minute
  const [currentTime, setCurrentTime] = useState(new Date());

  // Get timezone context for formatting times
  const { formatTime, formatTimeZoneAbbr, userTimeZone } = useTimeZone();

  // Update current time every minute to refresh filtering
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000); // Update every minute

    return () => clearInterval(interval);
  }, []);

  // Memoize slot counts for display
  const slotCounts = useMemo(() => {
    const totalAvailable = availableSlots?.length || 0;
    const totalUnavailable = unavailableSlots?.length || 0;
    const totalSlots = totalAvailable + totalUnavailable;

    return {
      available: totalAvailable,
      unavailable: totalUnavailable,
      total: totalSlots
    };
  }, [availableSlots, unavailableSlots, hourlyGroups, selectedDate]); // Recalculate when slots change

  const handleSlotSelect = useCallback((slot: TimeSlot) => {
    setSelectedSlot(slot);
    setIsBookingModalOpen(true);
  }, []);

  const handleBookingModalClose = useCallback(() => {
    setIsBookingModalOpen(false);
    setSelectedSlot(null);
  }, []);

  const handleBookingCreated = useCallback((booking: unknown) => {
    onBookingCreated(booking);
    handleBookingModalClose();
  }, [onBookingCreated, handleBookingModalClose]);

  // Utility functions for date validation (moved before handleDateChange)
  const getMinDate = (): Date => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today;
  };

  const getMaxDate = (): Date => {
    const today = new Date();
    const maxDate = new Date(today);
    maxDate.setDate(today.getDate() + 365); // Allow booking up to 1 year in advance
    maxDate.setHours(23, 59, 59, 999);
    return maxDate;
  };

  const isDateInValidRange = (date: Date): boolean => {
    const minDate = getMinDate();
    const maxDate = getMaxDate();
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    return dateOnly >= minDate && dateOnly <= new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate());
  };

  const handleDateChange = useCallback((date: Date) => {
    // Clear any previous date error
    setDateError(null);

    // Validate date is in allowed range (requirement 6.2)
    if (!isDateInValidRange(date)) {
      const minDate = getMinDate();
      const maxDate = getMaxDate();
      setDateError(`Please select a date from ${formatTime(minDate, { dateStyle: 'short' })} onwards. You can book any future date.`);
      return;
    }

    // Only call onDateChange if the date is valid
    onDateChange(date);
  }, [onDateChange, formatTime]);

  const formatDateDisplay = (date: Date): string => {
    return formatTime(date, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const generateDateOptions = (): Date[] => {
    const dates: Date[] = [];
    const today = new Date();
    // Generate dates from today to 60 days in the future for better flexibility
    for (let i = 0; i <= 60; i++) { // Include today (i=0) through day 60
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      dates.push(date);
    }
    return dates;
  };

  if (error) {
    return <TimeSlotGridError error={error} />;
  }

  return (
    <div className="space-y-6">
      {/* Date Selection */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-muted-foreground" />
          <span className="font-medium">Select Date:</span>
        </div>

        {/* Quick Date Options - Show first 21 days */}
        <div className="flex gap-2 flex-wrap">
          {generateDateOptions().slice(0, 21).map((date) => {
            const isSelected = isSameDay(date, selectedDate);
            const isToday = isSameDay(date, new Date());
            const isValidDate = isDateInValidRange(date);

            return (
              <Button
                key={date.toISOString()}
                variant={isSelected ? "default" : "outline"}
                size="sm"
                disabled={!isValidDate}
                onClick={() => handleDateChange(date)}
                className={`relative ${isSelected ? 'ring-2 ring-primary' : ''} ${!isValidDate ? 'opacity-50 cursor-not-allowed' : ''}`}
                title={!isValidDate ? 'Date is outside the allowed booking range' : undefined}
              >
                {isToday && (
                  <span
                    className="absolute -top-1.5 -right-1.5 h-3 w-3 rounded-full bg-green-500 border-2 border-white"
                  />
                )}
                {date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric'
                })}
              </Button>
            );
          })}
        </div>

        {/* Date Input for any date selection */}
        <div className="flex items-center gap-4">
          <span className="text-sm text-muted-foreground">Or choose any date:</span>
          <input
            type="date"
            value={formatDateForInput(selectedDate)}
            min={formatDateForInput(getMinDate())}
            max={formatDateForInput(getMaxDate())}
            onChange={(e) => {
              const newDate = parseDateFromInput(e.target.value);
              handleDateChange(newDate);
            }}
            className="px-3 py-2 border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          />
        </div>
      </div>

      {/* Date Error Display */}
      {dateError && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-600" />
            <h3 className="font-semibold text-red-800">Invalid Date Selection</h3>
          </div>
          <p className="text-sm text-red-700 mt-1">{dateError}</p>
        </div>
      )}

      {/* Selected Date Display with Real-time Status */}
      <div className="bg-primary/10 border border-primary/20 rounded-lg p-4">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-semibold text-primary">
            📅 Showing slots for {formatDateDisplay(selectedDate)} ({formatTimeZoneAbbr()})
          </h3>
          {isRefreshing && (
            <div className="flex items-center gap-2 text-xs text-primary">
              <div className="animate-spin rounded-full h-3 w-3 border-b border-primary"></div>
              <span>Updating slots...</span>
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Service: {service.name} • Duration: {service.durationMin} minutes
        </p>

        {/* Real-time status for today's slots (requirement 8.1, 8.2) */}
        {/* {isSameDay(selectedDate, new Date()) && (
          <div className="mt-2 p-2 bg-blue-50 border border-blue-200 rounded text-xs">
            <div className="flex items-center gap-2 text-blue-800">
              <Clock className="h-3 w-3" />
              <span className="font-medium">Smart scheduling active</span>
            </div>
            <p className="text-blue-700 mt-1">
              Showing slots from the next full hour onwards. Current time: {currentTime.toLocaleTimeString()}
            </p>
          </div>
        )} */}

        <p className="text-xs text-muted-foreground mt-2">
          Showing {slotCounts.available} available, {slotCounts.unavailable} fully booked ({slotCounts.total} total slots) • Last updated: {currentTime.toLocaleTimeString()}
        </p>
      </div>

      {/* Time Slots Grid with Loading Overlay */}
      <div className="relative">
        {/* Loading overlay during slot recalculation */}
        {(isLoading || isRefreshing) && (
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm z-10 flex items-center justify-center rounded-lg">
            <div className="flex items-center gap-3 bg-background border rounded-lg px-4 py-3 shadow-lg">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary"></div>
              <span className="text-sm font-medium">
                {isRefreshing ? 'Refreshing slots...' : 'Loading slots...'}
              </span>
            </div>
          </div>
        )}

        {slotCounts.total === 0 ? (
          <TimeSlotGridEmpty selectedDate={selectedDate} />
        ) : (
          <div className="space-y-8">
            {(hourlyGroups || []).map((group, index) => (
              <HourlySlotGroupComponent
                key={`${group.hour}-${group.hourValue}-${index}`}
                group={group}
                onSlotSelect={handleSlotSelect}
              />
            ))}
          </div>
        )}
      </div>

      {/* Booking Creation Modal */}
      {selectedSlot && (
        <BookingCreationModal
          isOpen={isBookingModalOpen}
          onClose={handleBookingModalClose}
          service={service}
          selectedSlot={selectedSlot}
          onBookingCreated={handleBookingCreated}
        />
      )}
    </div>
  );
}