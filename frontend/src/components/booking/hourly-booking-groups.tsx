"use client";

import { HourlyBookingGroup } from "@/components/booking/hourly-booking-group";
import { groupBookingsByHour } from "@/lib/booking-grouping-utils";
import { BookingDisplay } from "@/components/booking/booking-card";

interface HourlyBookingGroupsProps {
  bookings: BookingDisplay[];
  onCancelBooking?: (booking: BookingDisplay) => void;
  isLoading?: boolean;
  showActions?: boolean;
}

export function HourlyBookingGroups({
  bookings,
  onCancelBooking,
  isLoading = false,
  showActions = true
}: HourlyBookingGroupsProps) {
  // Group bookings by hour using the utility function
  const hourlyGroups = groupBookingsByHour(bookings);

  // If no bookings, show empty state
  if (!bookings || bookings.length === 0) {
    return (
      <div className="py-12 text-center">
        <div className="text-muted-foreground">
          <p className="text-lg font-medium">No bookings for today</p>
          <p className="text-sm mt-1">Bookings will appear here as they are scheduled</p>
        </div>
      </div>
    );
  }

  // If bookings exist but no groups (shouldn't happen), show fallback
  if (hourlyGroups.length === 0) {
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
      {hourlyGroups.map((group) => (
        <HourlyBookingGroup
          key={`hour-${group.hourValue}`}
          group={group}
          onCancelBooking={onCancelBooking}
          isLoading={isLoading}
          showActions={showActions}
        />
      ))}
    </div>
  );
}