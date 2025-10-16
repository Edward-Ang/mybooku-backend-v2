"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Users } from "lucide-react";
import { TimeSlot } from "@/lib/api";
import { useTimeZone } from "@/contexts/timezone-context";

interface SlotCardProps {
  slot: TimeSlot;
  onSelect: (slot: TimeSlot) => void;
}

export function SlotCard({ slot, onSelect }: SlotCardProps) {
  const { formatTime: formatTimeWithZone, formatTimeZoneAbbr } = useTimeZone();
  
  const formatTime = (date: Date): string => {
    // Use timezone-aware formatting if slot has timezone info, otherwise use display times
    if (slot.displayTimes) {
      // If backend provides formatted display times, use them
      return date === slot.startTime ? slot.displayTimes.startTime : slot.displayTimes.endTime;
    }
    
    // Fallback to timezone context formatting
    return formatTimeWithZone(date, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: undefined
    });
  };

  // Use comprehensive slot selection validation (requirement 9.4, 10.5)
  const isClickable = slot.isAvailable && 
                     slot.displayStatus === 'available' && 
                     slot.availableCapacity > 0 && 
                     !slot.isFullyBooked;

  const isFullyBooked = slot.displayStatus === 'fully-booked' || slot.isFullyBooked;

  return (
    <Card
      className={`p-4 transition-colors duration-200 ${
        isClickable
          ? 'cursor-pointer hover:bg-accent/50 border-border'
          : 'cursor-not-allowed bg-muted/30 border-muted opacity-60'
      }`}
      onClick={() => isClickable && onSelect(slot)}
      role={isClickable ? "button" : undefined}
      tabIndex={isClickable ? 0 : -1}
      onKeyDown={(e) => {
        if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onSelect(slot);
        }
      }}
      aria-label={
        isClickable
          ? `Book slot from ${formatTime(slot.startTime)} to ${formatTime(slot.endTime)}, ${slot.availableCapacity} of ${slot.totalCapacity} spots available`
          : `Slot from ${formatTime(slot.startTime)} to ${formatTime(slot.endTime)} is fully booked`
      }
      aria-disabled={!isClickable}
    >
      {/* Time Display */}
      <div className="flex items-center gap-2 mb-3">
        <Clock className="h-4 w-4 text-muted-foreground" />
        <div className="font-medium text-foreground">
          {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
          {slot.displayTimes?.timeZoneAbbr && (
            <span className="text-xs text-muted-foreground ml-1">
              {slot.displayTimes.timeZoneAbbr}
            </span>
          )}
        </div>
      </div>

      {/* Capacity and Status */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            {slot.availableCapacity} of {slot.totalCapacity} available
          </span>
        </div>
        
        {/* Simple status badge */}
        {slot.displayStatus === 'available' ? (
          <Badge variant="secondary" className="text-xs">
            Available
          </Badge>
        ) : slot.displayStatus === 'fully-booked' ? (
          <Badge variant="destructive" className="text-xs">
            Full
          </Badge>
        ) : (
          <Badge variant="outline" className="text-xs">
            Past
          </Badge>
        )}
      </div>
    </Card>
  );
}