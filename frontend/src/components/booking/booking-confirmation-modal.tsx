"use client";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calendar, Clock, CheckCircle, MapPin, Globe, CalendarPlus } from "lucide-react";
import { BookingWithTimeZone } from "@/lib/api";
import { generateGoogleCalendarLink } from "@/lib/calendar-utils";

interface BookingConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: BookingWithTimeZone;
  serviceName: string;
  businessName?: string;
  businessAddress?: string;
}

export function BookingConfirmationModal({
  isOpen,
  onClose,
  booking,
  serviceName,
  businessName,
  businessAddress
}: BookingConfirmationModalProps) {
  const { displayTimes, timeZoneInfo } = booking;

  // Generate Google Calendar link
  const calendarLink = generateGoogleCalendarLink({
    title: `${serviceName}${businessName ? ` - ${businessName}` : ''}`,
    startTime: booking.startTime,
    endTime: booking.endTime,
    description: `Booking confirmation for ${serviceName}\n\nCustomer: ${booking.customerName}\nEmail: ${booking.customerEmail}\nPhone: ${booking.customerPhone}${booking.bookingNumber ? `\nBooking #: ${booking.bookingNumber}` : ''}\n\n💡 Tip: After adding to calendar, click "Add notification" to set a 1-day reminder!`,
    location: businessAddress,
  });

  const handleAddToCalendar = () => {
    window.open(calendarLink, '_blank');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-green-600">
            <CheckCircle className="h-5 w-5" />
            Booking Confirmed!
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Success Message */}
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              Your booking has been successfully created. A confirmation email has been sent to {booking.customerEmail}.
            </AlertDescription>
          </Alert>

          {/* Booking Details */}
          <div className="bg-muted/50 rounded-lg p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{serviceName}</span>
            </div>

            <div className="flex items-center gap-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div className="flex flex-col space-y-1">
                <span className="font-medium">
                  {displayTimes.startTime.formatted}
                </span>
                <span className="text-xs text-muted-foreground">
                  {displayTimes.businessTime?.startTime} - {displayTimes.businessTime?.endTime} {displayTimes.businessTime?.abbreviation}
                </span>
              </div>
            </div>

            {/* Show different timezone information if user and business timezones differ */}
            {timeZoneInfo.hasDifferentTimeZones && displayTimes.userTime && (
              <div className="border-t pt-2 mt-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Globe className="h-4 w-4" />
                  <div className="flex flex-col space-y-1">
                    <span className="text-xs font-medium">Your local time:</span>
                    <span>
                      {displayTimes.userTime.startTime} - {displayTimes.userTime.endTime} {displayTimes.userTime.abbreviation}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Customer Information */}
            <div className="border-t pt-2 mt-2 space-y-1">
              <div className="text-xs text-muted-foreground">Customer Details:</div>
              <div className="text-sm">
                <div>{booking.customerName}</div>
                <div>{booking.customerEmail}</div>
                <div>{booking.customerPhone}</div>
              </div>
            </div>
          </div>

          {/* Timezone Information */}
          {timeZoneInfo.hasDifferentTimeZones && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <div className="flex items-center gap-2 text-sm text-blue-800">
                <MapPin className="h-4 w-4" />
                <span className="font-medium">Timezone Information</span>
              </div>
              <div className="mt-2 text-xs text-blue-700 space-y-1">
                <div>Business timezone: {timeZoneInfo.business.timeZone} ({timeZoneInfo.business.abbreviation})</div>
                {timeZoneInfo.user && (
                  <div>Your timezone: {timeZoneInfo.user.timeZone} ({timeZoneInfo.user.abbreviation})</div>
                )}
              </div>
            </div>
          )}

          {/* Next Steps */}
          <div className="text-sm text-muted-foreground">
            <div className="font-medium mb-1">Next Steps:</div>
            <ul className="list-disc list-inside space-y-1 text-xs">
              <li>You will receive a confirmation email shortly</li>
              <li>Please arrive 5-10 minutes before your appointment</li>
              <li>Contact the business if you need to reschedule or cancel</li>
            </ul>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-col gap-2">
          <Button
            onClick={handleAddToCalendar}
            className="w-full"
            variant="default"
          >
            <CalendarPlus className="h-4 w-4 mr-2" />
            Add to Google Calendar
          </Button>
          <Button onClick={onClose} className="w-full" variant="outline">
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}