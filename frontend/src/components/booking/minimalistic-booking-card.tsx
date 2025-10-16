"use client";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CheckCircle,
  XCircle,
  Ban,
  MoreVertical,
  Mail,
  Phone,
  Check,
  Copy
} from "lucide-react";
import { useState } from "react";
import { useTimeZone, useBusinessTimeZone } from "@/contexts/timezone-context";

// Re-export types from existing booking card for consistency
export { BookingStatus, PaymentStatus } from "./booking-card";
export type { BookingDisplay } from "./booking-card";

import { BookingStatus, PaymentStatus, BookingDisplay } from "./booking-card";

interface MinimalisticBookingCardProps {
  booking: BookingDisplay;
  onCancelBooking?: (booking: BookingDisplay) => void;
  isLoading?: boolean;
  showActions?: boolean;
}

// Minimalistic status configuration with theme-compatible colors
const minimalisticStatusConfig = {
  [BookingStatus.APPROVED]: {
    dot: 'bg-emerald-500 dark:bg-emerald-400',
    text: 'Confirmed',
    textColor: 'text-emerald-700 dark:text-emerald-300'
  },
  [BookingStatus.CANCELLED]: {
    dot: 'bg-gray-500 dark:bg-gray-400',
    text: 'Cancelled',
    textColor: 'text-gray-700 dark:text-gray-300'
  },
  [BookingStatus.COMPLETED]: {
    dot: 'bg-blue-500 dark:bg-blue-400',
    text: 'Completed',
    textColor: 'text-blue-700 dark:text-blue-300'
  }
};

// Minimalistic payment status configuration with theme compatibility
const minimalisticPaymentConfig = {
  [PaymentStatus.UNPAID]: {
    dot: 'bg-orange-500 dark:bg-orange-400',
    text: 'Unpaid',
    textColor: 'text-orange-700 dark:text-orange-300'
  },
  [PaymentStatus.PAID]: {
    dot: 'bg-green-500 dark:bg-green-400',
    text: 'Paid',
    textColor: 'text-green-700 dark:text-green-300'
  },
  [PaymentStatus.REFUNDED]: {
    dot: 'bg-purple-500 dark:bg-purple-400',
    text: 'Refunded',
    textColor: 'text-purple-700 dark:text-purple-300'
  }
};

export function MinimalisticBookingCard({
  booking,
  onCancelBooking,
  isLoading = false,
  showActions = true
}: MinimalisticBookingCardProps) {
  const statusInfo = minimalisticStatusConfig[booking.status];
  const paymentInfo = minimalisticPaymentConfig[booking.paymentStatus];

  // State for clipboard copy feedback
  const [emailCopied, setEmailCopied] = useState(false);
  const [phoneCopied, setPhoneCopied] = useState(false);

  // Get timezone context for formatting
  const { formatTime, formatTimeZoneAbbr } = useTimeZone();
  const { formatTimeWithBusinessZone, hasDifferentTimeZones } = useBusinessTimeZone();

  // Format time range for display with timezone context
  const formatTimeRange = (startDate: Date, endDate: Date) => {
    if (hasDifferentTimeZones) {
      // Show dual timezone display when user and business are in different zones
      const userStartTime = formatTime(startDate, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      const userEndTime = formatTime(endDate, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      const businessTime = formatTimeWithBusinessZone(startDate);
      return `${userStartTime} - ${userEndTime} ${formatTimeZoneAbbr()} (${businessTime})`;
    } else {
      // Single timezone display
      const startTime = formatTime(startDate, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      const endTime = formatTime(endDate, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      return `${startTime} - ${endTime} ${formatTimeZoneAbbr()}`;
    }
  };



  // Check if business can cancel this booking
  const canBusinessCancelBooking = () => {
    if ([BookingStatus.CANCELLED, BookingStatus.COMPLETED].includes(booking.status)) {
      return false;
    }

    if (!booking.isUpcoming && !booking.isToday) {
      return false;
    }

    return true;
  };

  // Show cancellation button
  const showCancelButton = canBusinessCancelBooking() && onCancelBooking;

  // Clipboard copy functions
  const copyToClipboard = async (text: string, type: 'email' | 'phone') => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === 'email') {
        setEmailCopied(true);
        setTimeout(() => setEmailCopied(false), 2000);
      } else {
        setPhoneCopied(true);
        setTimeout(() => setPhoneCopied(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy to clipboard:', err);
    }
  };

  return (
    <div className={`
      border border-border rounded-lg p-4 bg-card text-card-foreground
      transition-all duration-200 ease-in-out
      hover:shadow-md hover:border-border/80
      ${isLoading ? 'opacity-50 pointer-events-none' : ''}
    `}>
      {/* Vertical Layout: Time Range, Customer Name, Services */}

      {/* Time Range - Top priority */}
      <div className="flex justify-between items-start mb-2">
        <div className="bg-primary/10 text-primary px-3 py-1.5 rounded text-sm font-medium whitespace-nowrap">
          {formatTimeRange(booking.startTime, booking.endTime)}
        </div>

        {/* Action Menu - Top right corner */}
        {showActions && showCancelButton && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-muted-foreground/60 hover:text-foreground hover:bg-muted/50 shrink-0 transition-all duration-200"
                disabled={isLoading}
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 shadow-lg border-border/50">
              {showCancelButton && onCancelBooking && (
                <DropdownMenuItem
                  onClick={() => onCancelBooking(booking)}
                  disabled={isLoading}
                  className="text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950 cursor-pointer"
                >
                  <Ban className="h-4 w-4 mr-2" />
                  Cancel Booking
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {booking.bookingNumber && (
        <div className="flex items-center gap-2 text-sm font-mono text-muted-foreground mb-2">
          <span>#{booking.bookingNumber}</span>
        </div>
      )}

      {/* Customer Name - Second priority */}
      <h3 className="font-semibold text-foreground text-lg mb-1 truncate leading-tight">
        {booking.customerName}
      </h3>

      {/* Service Name - Third priority */}
      <div className="text-sm text-muted-foreground mb-4 leading-relaxed">
        {booking.serviceName}
      </div>

      {/* Card Footer - Status indicators and contact info */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 text-xs">
        {/* Status Indicators - Subtle and minimal */}
        <div className="flex items-center gap-3 flex-wrap">
          {/* Booking Status */}
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${statusInfo.dot} shadow-sm`} />
            <span className={`${statusInfo.textColor} font-medium`}>{statusInfo.text}</span>
          </div>

          {/* Payment Status */}
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${paymentInfo.dot} shadow-sm`} />
            <span className={`${paymentInfo.textColor} font-medium`}>{paymentInfo.text}</span>
          </div>
        </div>

        {/* Separator - Hidden on mobile when stacked */}
        <span className="hidden sm:inline text-muted-foreground/60">•</span>

        {/* Contact Information - Icon only with tooltips and clipboard copy */}
        <div className="flex items-center gap-2 text-muted-foreground">
          {/* Email Icon with Tooltip and Copy */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => copyToClipboard(booking.customerEmail, 'email')}
                className="flex items-center justify-center w-8 h-8 sm:w-6 sm:h-6 hover:text-primary hover:bg-primary/10 transition-all duration-200 rounded group touch-manipulation"
                aria-label={`Copy email: ${booking.customerEmail}`}
              >
                {emailCopied ? (
                  <Check className="h-4 w-4 sm:h-3 sm:w-3 text-green-600 dark:text-green-400" />
                ) : (
                  <Mail className="h-4 w-4 sm:h-3 sm:w-3 group-hover:scale-110 transition-transform duration-200" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="bg-popover text-popover-foreground border border-border shadow-md">
              <p className="text-xs">
                {emailCopied ? 'Copied!' : `${booking.customerEmail}`}
              </p>
            </TooltipContent>
          </Tooltip>

          <span className="text-muted-foreground/60">•</span>

          {/* Phone Icon with Tooltip and Copy */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => copyToClipboard(booking.customerPhone, 'phone')}
                className="flex items-center justify-center w-8 h-8 sm:w-6 sm:h-6 hover:text-primary hover:bg-primary/10 transition-all duration-200 rounded group touch-manipulation"
                aria-label={`Copy phone: ${booking.customerPhone}`}
              >
                {phoneCopied ? (
                  <Check className="h-4 w-4 sm:h-3 sm:w-3 text-green-600 dark:text-green-400" />
                ) : (
                  <Phone className="h-4 w-4 sm:h-3 sm:w-3 group-hover:scale-110 transition-transform duration-200" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top" className="bg-popover text-popover-foreground border border-border shadow-md">
              <p className="text-xs">
                {phoneCopied ? 'Copied!' : `${booking.customerPhone}`}
              </p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}