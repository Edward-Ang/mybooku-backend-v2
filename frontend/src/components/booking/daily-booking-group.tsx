"use client";

import { DailyBookingGroup as DailyBookingGroupType } from "@/lib/date-booking-grouping-utils";
import { BookingDisplay } from "@/components/booking/booking-card";
import { MinimalisticBookingCard } from "@/components/booking/minimalistic-booking-card";
import { Calendar, Clock } from "lucide-react";

interface DailyBookingGroupProps {
  group: DailyBookingGroupType;
  onCancelBooking?: (booking: BookingDisplay) => void;
  isLoading?: boolean;
  showActions?: boolean;
}

export function DailyBookingGroup({
  group,
  onCancelBooking,
  isLoading = false,
  showActions = true
}: DailyBookingGroupProps) {
  // Determine styling based on date context
  const getHeaderStyling = () => {
    if (group.isToday) {
      return "bg-blue-50/50 border-blue-200 hover:bg-blue-50/70 dark:bg-blue-950/30 dark:border-blue-800 dark:hover:bg-blue-950/50";
    }
    if (group.isTomorrow) {
      return "bg-green-50/50 border-green-200 hover:bg-green-50/70 dark:bg-green-950/30 dark:border-green-800 dark:hover:bg-green-950/50";
    }
    if (group.isPast) {
      return "bg-gray-50/50 border-gray-200 hover:bg-gray-50/70 dark:bg-gray-900/30 dark:border-gray-700 dark:hover:bg-gray-900/50";
    }
    return "bg-muted/30 border-border hover:bg-muted/40";
  };

  const getDateTextStyling = () => {
    if (group.isToday) {
      return "text-blue-900 dark:text-blue-100";
    }
    if (group.isTomorrow) {
      return "text-green-900 dark:text-green-100";
    }
    if (group.isPast) {
      return "text-gray-600 dark:text-gray-400";
    }
    return "text-foreground";
  };

  return (
    <div className="relative">
      {/* Container with styling consistent with schedule page design */}
      <div className="border border-border rounded-lg overflow-hidden">
        {/* Date Header - enhanced with contextual styling */}
        <div className={`border-b px-3 py-2.5 sm:px-4 sm:py-3 lg:px-5 lg:py-4 transition-colors duration-200 ${getHeaderStyling()}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 sm:gap-3">
              <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-muted-foreground" />
              <div className="flex flex-col">
                <h3 className={`text-base font-semibold sm:text-lg lg:text-xl ${getDateTextStyling()}`}>
                  {group.date}
                </h3>
                <p className="text-xs text-muted-foreground sm:text-sm">
                  {group.fullDate}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground sm:text-sm lg:text-base lg:font-medium">
              <Clock className="h-3 w-3 sm:h-4 sm:w-4" />
              <span>
                {group.count} {group.count === 1 ? 'booking' : 'bookings'}
              </span>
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
              <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No bookings for this date</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}