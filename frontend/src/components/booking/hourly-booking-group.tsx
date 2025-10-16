"use client";

import { HourlyBookingGroup as HourlyBookingGroupType } from "@/lib/booking-grouping-utils";
import { BookingDisplay } from "@/components/booking/booking-card";
import { MinimalisticBookingCard } from "@/components/booking/minimalistic-booking-card";

interface HourlyBookingGroupProps {
  group: HourlyBookingGroupType;
  onCancelBooking?: (booking: BookingDisplay) => void;
  isLoading?: boolean;
  showActions?: boolean;
}

export function HourlyBookingGroup({
  group,
  onCancelBooking,
  isLoading = false,
  showActions = true
}: HourlyBookingGroupProps) {
  return (
    <div className="relative">
      {/* Container with styling consistent with schedule page's HourlySlotGroup */}
      <div className="border border-border rounded-lg overflow-hidden">
        {/* Time Header - matches schedule page design with responsive enhancements */}
        <div className="bg-muted/30 border-b px-3 py-2.5 sm:px-4 sm:py-3 lg:px-5 lg:py-4 transition-colors duration-200 hover:bg-muted/40">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground sm:text-lg lg:text-xl">
              {group.hour}
            </h3>
            <div className="text-xs text-muted-foreground sm:text-sm lg:text-base lg:font-medium">
              {group.count} {group.count === 1 ? 'booking' : 'bookings'}
            </div>
          </div>
        </div>

        {/* Bookings Grid - Mobile-first responsive design with desktop optimizations */}
        <div className="p-3 sm:p-4 lg:p-5 xl:p-6">
          {group.bookings.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-4 lg:gap-5 xl:gap-6">
              {group.bookings.map((booking) => (
                <MinimalisticBookingCard
                  key={booking.id}
                  booking={booking}
                  onCancelBooking={onCancelBooking}
                  isLoading={isLoading}
                  showActions={showActions}
                />
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-sm text-muted-foreground sm:py-8 lg:py-12">
              No bookings for this hour
            </div>
          )}
        </div>
      </div>
    </div>
  );
}