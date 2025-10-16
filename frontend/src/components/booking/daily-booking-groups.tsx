"use client";

import { DailyBookingGroup } from "@/components/booking/daily-booking-group";
import { groupBookingsByDateAscending, groupBookingsByDateDescending } from "@/lib/date-booking-grouping-utils";
import { BookingDisplay } from "@/components/booking/booking-card";

interface DailyBookingGroupsProps {
  bookings: BookingDisplay[];
  onCancelBooking?: (booking: BookingDisplay) => void;
  isLoading?: boolean;
  showActions?: boolean;
  tab?: 'future' | 'past'
}

export function DailyBookingGroups({
  bookings,
  onCancelBooking,
  isLoading = false,
  showActions = true,
  tab
}: DailyBookingGroupsProps) {
  // Group bookings by date using the utility function
  const dailyGroups = tab === 'future' ? groupBookingsByDateAscending(bookings) : groupBookingsByDateDescending(bookings);

  // If no bookings, show empty state
  if (!bookings || bookings.length === 0) {
    return (
      <div className="py-12 text-center">
        <div className="text-muted-foreground">
          <p className="text-lg font-medium">No bookings scheduled</p>
          <p className="text-sm mt-1">Bookings will appear here as they are scheduled</p>
        </div>
      </div>
    );
  }

  // If bookings exist but no groups (shouldn't happen), show fallback
  if (dailyGroups.length === 0) {
    return (
      <div className="py-12 text-center">
        <div className="text-muted-foreground">
          <p className="text-lg font-medium">Unable to group bookings</p>
          <p className="text-sm mt-1">Please refresh the page</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 lg:space-y-8">
      {dailyGroups.map((group) => (
        <DailyBookingGroup
          key={`date-${group.dateValue}`}
          group={group}
          onCancelBooking={onCancelBooking}
          isLoading={isLoading}
          showActions={showActions}
        />
      ))}
    </div>
  );
}
