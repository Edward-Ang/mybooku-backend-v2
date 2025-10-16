"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Calendar, 
  Clock, 
  Mail, 
  Phone, 
  User, 
  Wrench,
  CheckCircle,
  XCircle,
  Ban,
  Clock3,
  MoreVertical,
  DollarSign
} from "lucide-react";
import { useTimeZone, useBusinessTimeZone } from "@/contexts/timezone-context";

// Booking status enum matching backend
export enum BookingStatus {
  APPROVED = 'approved',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
}

// Payment status enum matching backend
export enum PaymentStatus {
  UNPAID = 'unpaid',
  PAID = 'paid',
  REFUNDED = 'refunded',
}

// Booking display interface based on design document
export interface BookingDisplay {
  id: string;
  bookingNumber?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  serviceName: string;
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  userId?: string; // For cancellation authorization
  createdAt: Date;
  // Computed fields
  formattedTimeRange: string;
  isUpcoming: boolean;
  isPast: boolean;
  isToday: boolean;
  canBeCancelled?: boolean; // Based on 1-hour rule
  hoursUntilStart?: number;
}

interface BookingCardProps {
  booking: BookingDisplay;
  onCancelBooking?: (booking: BookingDisplay) => void;
  isLoading?: boolean;
  showActions?: boolean; // Whether to show the 3-dot menu
}

// Status configuration for visual indicators
const statusConfig = {
  [BookingStatus.APPROVED]: {
    label: 'Confirmed',
    variant: 'default' as const,
    icon: CheckCircle,
    dotColor: 'bg-emerald-400',
    bgColor: 'bg-emerald-50',
    textColor: 'text-emerald-800',
    borderColor: 'border-emerald-200',
  },
  [BookingStatus.CANCELLED]: {
    label: 'Cancelled',
    variant: 'secondary' as const,
    icon: Ban,
    dotColor: 'bg-gray-400',
    bgColor: 'bg-gray-50',
    textColor: 'text-gray-800',
    borderColor: 'border-gray-200',
  },
  [BookingStatus.COMPLETED]: {
    label: 'Completed',
    variant: 'secondary' as const,
    icon: CheckCircle,
    dotColor: 'bg-blue-400',
    bgColor: 'bg-blue-50',
    textColor: 'text-blue-800',
    borderColor: 'border-blue-200',
  },
};

// Payment status configuration
const paymentConfig = {
  [PaymentStatus.UNPAID]: {
    label: 'Unpaid',
    icon: DollarSign,
    dotColor: 'bg-orange-400',
    bgColor: 'bg-orange-50',
    textColor: 'text-orange-800',
    borderColor: 'border-orange-200',
  },
  [PaymentStatus.PAID]: {
    label: 'Paid',
    icon: CheckCircle,
    dotColor: 'bg-green-400',
    bgColor: 'bg-green-50',
    textColor: 'text-green-800',
    borderColor: 'border-green-200',
  },
  [PaymentStatus.REFUNDED]: {
    label: 'Refunded',
    icon: DollarSign,
    dotColor: 'bg-purple-400',
    bgColor: 'bg-purple-50',
    textColor: 'text-purple-800',
    borderColor: 'border-purple-200',
  },
};

export function BookingCard({
  booking,
  onCancelBooking,
  isLoading = false,
  showActions = true
}: BookingCardProps) {
  const statusInfo = statusConfig[booking.status];
  const paymentInfo = paymentConfig[booking.paymentStatus];
  const StatusIcon = statusInfo.icon;
  const PaymentIcon = paymentInfo.icon;

  // Get timezone context for formatting
  const { formatTime, formatTimeZoneAbbr } = useTimeZone();
  const { formatTimeWithBusinessZone, hasDifferentTimeZones } = useBusinessTimeZone();

  // Format time range for display with timezone context
  const formatTimeRange = (start: Date, end: Date) => {
    if (hasDifferentTimeZones) {
      // Show dual timezone display when user and business are in different zones
      const userStartTime = formatTime(start, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      const userEndTime = formatTime(end, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      const businessTime = formatTimeWithBusinessZone(start);
      return `${userStartTime} - ${userEndTime} ${formatTimeZoneAbbr()} (${businessTime})`;
    } else {
      // Single timezone display
      const startTime = formatTime(start, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      const endTime = formatTime(end, { hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: undefined });
      return `${startTime} - ${endTime} ${formatTimeZoneAbbr()}`;
    }
  };

  // Format date for display with timezone context
  const formatDate = (date: Date) => {
    return formatTime(date, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZoneName: undefined
    });
  };

  // Calculate hours until booking start
  const calculateHoursUntilStart = () => {
    const now = new Date();
    const start = new Date(booking.startTime);
    const diffMs = start.getTime() - now.getTime();
    return Math.max(0, diffMs / (1000 * 60 * 60));
  };

  // Check if business can cancel this booking
  const canBusinessCancelBooking = () => {
    // Booking must be in a cancellable status (not already cancelled or completed)
    if ([BookingStatus.CANCELLED, BookingStatus.COMPLETED].includes(booking.status)) {
      return false;
    }

    // Must be upcoming (today or future)
    if (!booking.isUpcoming && !booking.isToday) {
      return false;
    }

    // Business can cancel any booking (authorization handled on backend)
    return true;
  };

  // Get cancellation eligibility info
  const getCancellationInfo = () => {
    const hoursUntilStart = booking.hoursUntilStart ?? calculateHoursUntilStart();
    const canCancel = booking.canBeCancelled ?? (hoursUntilStart >= 1);

    return {
      hoursUntilStart,
      canCancel,
      message: canCancel
        ? `${hoursUntilStart.toFixed(1)}h until start`
        : 'Less than 1h remaining'
    };
  };

  // Show cancellation button
  const showCancelButton = canBusinessCancelBooking() && onCancelBooking;
  const cancellationInfo = showCancelButton ? getCancellationInfo() : null;

  return (
    <Card className={`transition-all duration-200 hover:shadow-lg hover:-translate-y-1 border-0 border-l-4 ${statusInfo.borderColor} ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-start gap-4 flex-1">
            {/* Avatar with status indicator */}
            <div className="relative">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white shadow-sm">
                <User className="h-6 w-6" />
              </div>
              <div className={`absolute -bottom-1 -right-1 h-4 w-4 rounded-full ${statusInfo.dotColor} border-2 border-white`} />
            </div>
            
            {/* Customer info */}
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-lg text-foreground leading-tight">
                {booking.customerName}
              </h3>
              {booking.bookingNumber && (
                <div className="text-xs text-muted-foreground font-mono mt-0.5">
                  #{booking.bookingNumber}
                </div>
              )}
              <div className="flex items-center gap-2 mt-1">
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Wrench className="h-3.5 w-3.5" />
                  <span className="font-medium">{booking.serviceName}</span>
                </div>
              </div>
              
              {/* Status badges */}
              <div className="flex items-center gap-2 mt-2">
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${statusInfo.bgColor} ${statusInfo.textColor} border ${statusInfo.borderColor}`}>
                  <StatusIcon className="h-3 w-3" />
                  {statusInfo.label}
                </div>
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${paymentInfo.bgColor} ${paymentInfo.textColor} border ${paymentInfo.borderColor}`}>
                  <PaymentIcon className="h-3 w-3" />
                  {paymentInfo.label}
                </div>
              </div>
            </div>
          </div>
          
          {/* 3-dot menu */}
          {showActions && (canBusinessCancelBooking() || showActionButtons) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                  disabled={isLoading}
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                {canBusinessCancelBooking() && onCancelBooking && (
                  <DropdownMenuItem
                    onClick={() => onCancelBooking(booking)}
                    disabled={isLoading}
                    className="text-red-600 focus:text-red-600"
                  >
                    <Ban className="h-4 w-4 mr-2" />
                    Cancel Booking
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {/* Date and Time - Prominent display */}
        <div className="bg-gray-50/50 rounded-lg p-3 mb-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Date</p>
                <p className="text-sm font-semibold text-foreground">{formatDate(booking.startTime)}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-100 text-purple-600">
                <Clock className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Time</p>
                <p className="text-sm font-semibold text-foreground">{formatTimeRange(booking.startTime, booking.endTime)}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Contact Information */}
        <div className="space-y-2">
          <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50/50 transition-colors group">
            <div className="flex h-6 w-6 items-center justify-center">
              <Mail className="h-4 w-4 text-muted-foreground group-hover:text-blue-600 transition-colors" />
            </div>
            <a 
              href={`mailto:${booking.customerEmail}`}
              className="text-sm text-muted-foreground hover:text-blue-600 transition-colors truncate flex-1"
            >
              {booking.customerEmail}
            </a>
          </div>
          <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50/50 transition-colors group">
            <div className="flex h-6 w-6 items-center justify-center">
              <Phone className="h-4 w-4 text-muted-foreground group-hover:text-green-600 transition-colors" />
            </div>
            <a 
              href={`tel:${booking.customerPhone}`}
              className="text-sm text-muted-foreground hover:text-green-600 transition-colors flex-1"
            >
              {booking.customerPhone}
            </a>
          </div>
        </div>

        {/* Cancellation Eligibility Info */}
        {showCancelButton && cancellationInfo && (
          <div className="mt-4 pt-3 border-t border-gray-100">
            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium ${
              cancellationInfo.canCancel
                ? 'bg-green-50 text-green-700 border border-green-200'
                : 'bg-amber-50 text-amber-700 border border-amber-200'
            }`}>
              <Clock className="h-3.5 w-3.5" />
              {cancellationInfo.message}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}