"use client";

import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ChevronDown, ChevronRight, Calendar, Clock } from "lucide-react";
import { BookingDisplay } from "./booking-card";

// Hourly booking group interface matching design document
export interface HourlyBookingGroup {
  hour: number; // 0-23
  displayHour: string; // "15:00"
  bookingCount: number;
  bookings: BookingDisplay[];
  isExpanded: boolean;
}

interface HourlyTreeStructureProps {
  bookings: BookingDisplay[];
  selectedBookingId?: string;
  onBookingSelect?: (bookingId: string) => void;
  loading?: boolean;
  className?: string;
}

export function HourlyTreeStructure({
  bookings,
  selectedBookingId,
  onBookingSelect,
  loading = false,
  className = ""
}: HourlyTreeStructureProps) {
  const [expandedHours, setExpandedHours] = useState<Set<number>>(new Set());

  // Group bookings by start hour
  const hourlyGroups = useMemo(() => {
    const groups = new Map<number, BookingDisplay[]>();
    
    bookings.forEach(booking => {
      const hour = booking.startTime.getHours();
      if (!groups.has(hour)) {
        groups.set(hour, []);
      }
      groups.get(hour)!.push(booking);
    });

    // Convert to array and sort by hour
    const groupArray: HourlyBookingGroup[] = Array.from(groups.entries())
      .map(([hour, bookings]) => ({
        hour,
        displayHour: `${hour.toString().padStart(2, '0')}:00`,
        bookingCount: bookings.length,
        bookings: bookings.sort((a, b) => a.startTime.getTime() - b.startTime.getTime()),
        isExpanded: expandedHours.has(hour)
      }))
      .sort((a, b) => a.hour - b.hour);

    return groupArray;
  }, [bookings, expandedHours]);

  // Auto-expand hours with selected booking
  useEffect(() => {
    if (selectedBookingId) {
      const selectedBooking = bookings.find(b => b.id === selectedBookingId);
      if (selectedBooking) {
        const hour = selectedBooking.startTime.getHours();
        setExpandedHours(prev => new Set([...prev, hour]));
      }
    }
  }, [selectedBookingId, bookings]);

  // Toggle hour group expansion
  const toggleHourExpansion = (hour: number) => {
    setExpandedHours(prev => {
      const newSet = new Set(prev);
      if (newSet.has(hour)) {
        newSet.delete(hour);
      } else {
        newSet.add(hour);
      }
      return newSet;
    });
  };

  // Handle booking selection
  const handleBookingClick = (bookingId: string) => {
    onBookingSelect?.(bookingId);
  };

  // Format time for display
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: false,
    });
  };

  // Format time range for booking display
  const formatTimeRange = (start: Date, end: Date) => {
    return `${formatTime(start)} - ${formatTime(end)}`;
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="h-5 w-5" />
            Schedule Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="animate-pulse">
                <div className="h-8 bg-gray-200 rounded mb-2"></div>
                <div className="ml-6 space-y-2">
                  <div className="h-6 bg-gray-100 rounded w-3/4"></div>
                  <div className="h-6 bg-gray-100 rounded w-2/3"></div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (hourlyGroups.length === 0) {
    return (
      <Card className={className}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="h-5 w-5" />
            Schedule Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p className="text-lg font-medium mb-2">No bookings scheduled for today</p>
            <p className="text-sm">Your schedule is clear!</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Calendar className="h-5 w-5" />
          Schedule Overview
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {bookings.length} booking{bookings.length !== 1 ? 's' : ''} across {hourlyGroups.length} time slot{hourlyGroups.length !== 1 ? 's' : ''}
        </p>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {hourlyGroups.map((group) => (
            <div key={group.hour} className="border rounded-lg">
              {/* Hour Header */}
              <Button
                variant="ghost"
                onClick={() => toggleHourExpansion(group.hour)}
                className="w-full justify-start p-3 h-auto font-medium hover:bg-muted/50"
              >
                <div className="flex items-center gap-2 flex-1">
                  {group.isExpanded ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                  <span className="text-base">
                    📅 {group.displayHour} ({group.bookingCount} booking{group.bookingCount !== 1 ? 's' : ''})
                  </span>
                </div>
              </Button>

              {/* Expanded Bookings */}
              {group.isExpanded && (
                <div className="border-t bg-muted/20">
                  {group.bookings.map((booking, index) => (
                    <div key={booking.id} className="border-b last:border-b-0">
                      <Button
                        variant="ghost"
                        onClick={() => handleBookingClick(booking.id)}
                        className={`w-full justify-start p-3 h-auto text-left hover:bg-muted/50 ${
                          selectedBookingId === booking.id 
                            ? 'bg-primary/10 border-l-4 border-l-primary' 
                            : ''
                        }`}
                      >
                        <div className="flex items-start gap-3 flex-1">
                          <span className="text-muted-foreground text-sm mt-0.5">
                            └──
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <Clock className="h-3 w-3 text-muted-foreground" />
                              <span className="font-medium text-sm">
                                {formatTimeRange(booking.startTime, booking.endTime)}
                              </span>
                            </div>
                            <div className="text-sm text-muted-foreground truncate">
                              {booking.customerName} • {booking.serviceName}
                            </div>
                          </div>
                          {selectedBookingId === booking.id && (
                            <div className="h-2 w-2 bg-primary rounded-full flex-shrink-0 mt-2" />
                          )}
                        </div>
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="mt-4 pt-4 border-t text-xs text-muted-foreground">
          <p>Click on time slots to highlight bookings in the main list</p>
        </div>
      </CardContent>
    </Card>
  );
}