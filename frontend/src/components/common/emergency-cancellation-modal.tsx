"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertTriangle, Ban, Calendar, Clock, User, Mail, Phone, CheckCircle } from "lucide-react";
import { BookingDisplay, BookingStatus } from "@/components/booking/booking-card";
import { toast } from "sonner";

interface CancellationValidation {
  canCancel: boolean;
  hoursRemaining: number;
  message: string;
}

interface EmergencyCancellationModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: BookingDisplay | null;
  onBookingCancelled: (booking: BookingDisplay) => void;
  onValidateCancellation?: (bookingId: string) => Promise<CancellationValidation>;
  onCancelBooking?: (bookingId: string) => Promise<{ success: boolean; message: string }>;
}

export function EmergencyCancellationModal({
  isOpen,
  onClose,
  booking,
  onBookingCancelled,
  onValidateCancellation,
  onCancelBooking
}: EmergencyCancellationModalProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [isValidating, setIsValidating] = useState(false);
  const [validation, setValidation] = useState<CancellationValidation | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset state when modal opens/closes
  useEffect(() => {
    if (isOpen && booking) {
      setShowConfirmation(false);
      setError(null);
      setValidation(null);
      validateCancellation();
    } else {
      setShowConfirmation(false);
      setError(null);
      setValidation(null);
    }
  }, [isOpen, booking]);

  // Validate cancellation eligibility
  const validateCancellation = async () => {
    if (!booking || !onValidateCancellation) {
      // Fallback validation using client-side calculation
      const hoursUntilStart = calculateHoursUntilStart(booking?.startTime);
      setValidation({
        canCancel: hoursUntilStart >= 1,
        hoursRemaining: hoursUntilStart,
        message: hoursUntilStart >= 1 
          ? `${hoursUntilStart.toFixed(1)} hours remaining until booking start`
          : "Less than 1 hour remaining before scheduled time"
      });
      return;
    }

    try {
      setIsValidating(true);
      setError(null);
      const result = await onValidateCancellation(booking.id);
      setValidation(result);
    } catch (error) {
      console.error('Error validating cancellation:', error);
      setError('Failed to validate cancellation eligibility. Please try again.');
      
      // Fallback to client-side validation
      const hoursUntilStart = calculateHoursUntilStart(booking.startTime);
      setValidation({
        canCancel: hoursUntilStart >= 1,
        hoursRemaining: hoursUntilStart,
        message: hoursUntilStart >= 1 
          ? `${hoursUntilStart.toFixed(1)} hours remaining until booking start`
          : "Less than 1 hour remaining before scheduled time"
      });
    } finally {
      setIsValidating(false);
    }
  };

  // Calculate hours until booking start (client-side fallback)
  const calculateHoursUntilStart = (startTime?: Date) => {
    if (!startTime) return 0;
    const now = new Date();
    const start = new Date(startTime);
    const diffMs = start.getTime() - now.getTime();
    return Math.max(0, diffMs / (1000 * 60 * 60));
  };

  // Handle cancellation execution
  const handleCancelBooking = async () => {
    if (!booking || !onCancelBooking) return;

    try {
      setIsProcessing(true);
      setError(null);

      const result = await onCancelBooking(booking.id);
      
      if (result.success) {
        // Update booking status optimistically
        const cancelledBooking: BookingDisplay = {
          ...booking,
          status: BookingStatus.CANCELLED
        };
        
        onBookingCancelled(cancelledBooking);
        onClose();
        toast.success(result.message || 'Booking cancelled successfully');
      } else {
        setError(result.message || 'Failed to cancel booking');
      }
    } catch (error) {
      console.error('Error cancelling booking:', error);
      setError(error instanceof Error ? error.message : 'Failed to cancel booking. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle modal close
  const handleClose = () => {
    if (isProcessing) return;
    onClose();
  };

  // Handle proceed to confirmation
  const handleProceedToConfirmation = () => {
    if (validation?.canCancel) {
      setShowConfirmation(true);
    }
  };

  // Handle back to validation
  const handleBackToValidation = () => {
    setShowConfirmation(false);
  };

  // Format time for display
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Format date for display
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  if (!booking) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ban className="h-5 w-5 text-red-600" />
            {showConfirmation ? 'Confirm Cancellation' : 'Cancel Booking'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Booking Details */}
          <div className="bg-muted/50 p-4 rounded-lg space-y-3">
            {/* Customer Info */}
            <div className="flex items-center gap-3">
              <User className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="font-medium">{booking.customerName}</p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Mail className="h-3 w-3" />
                    {booking.customerEmail}
                  </div>
                  {booking.customerPhone && (
                    <div className="flex items-center gap-1">
                      <Phone className="h-3 w-3" />
                      {booking.customerPhone}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Service Info */}
            <div className="flex items-center gap-3">
              <div className="h-4 w-4 rounded bg-blue-100 dark:bg-blue-900 flex items-center justify-center">
                <div className="h-2 w-2 rounded bg-blue-600"></div>
              </div>
              <div>
                <p className="font-medium">{booking.serviceName}</p>
              </div>
            </div>

            {/* Date & Time */}
            <div className="flex items-center gap-3">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="font-medium">{formatDate(booking.startTime)}</p>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
                </div>
              </div>
            </div>
          </div>

          {/* Validation State */}
          {isValidating && (
            <div className="border rounded-lg p-4 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
              <div className="flex items-center gap-3">
                <div className="animate-spin h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full" />
                <span className="text-blue-800 dark:text-blue-200">
                  Checking cancellation eligibility...
                </span>
              </div>
            </div>
          )}

          {/* Validation Results */}
          {validation && !isValidating && !showConfirmation && (
            <div className={`border rounded-lg p-4 ${
              validation.canCancel
                ? 'border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800'
                : 'border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800'
            }`}>
              <div className="flex items-start gap-3">
                {validation.canCancel ? (
                  <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
                )}
                <div>
                  <h5 className={`font-medium ${
                    validation.canCancel
                      ? 'text-green-800 dark:text-green-200'
                      : 'text-red-800 dark:text-red-200'
                  }`}>
                    {validation.canCancel ? 'Cancellation Allowed' : 'Cancellation Not Allowed'}
                  </h5>
                  <p className={`text-sm mt-1 ${
                    validation.canCancel
                      ? 'text-green-700 dark:text-green-300'
                      : 'text-red-700 dark:text-red-300'
                  }`}>
                    {validation.message}
                  </p>
                  {validation.canCancel && (
                    <p className="text-sm mt-2 text-green-700 dark:text-green-300">
                      This booking can be cancelled as there is more than 1 hour remaining before the scheduled time.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Confirmation Step */}
          {showConfirmation && validation?.canCancel && (
            <div className="border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800 border rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
                <div>
                  <h5 className="font-medium text-red-800 dark:text-red-200">
                    Are you sure you want to cancel this customer&apos;s booking?
                  </h5>
                  <p className="text-sm text-red-700 dark:text-red-300 mt-1">
                    This action cannot be undone. The booking will be cancelled and the time slot will become available for other customers. The customer should be notified of the cancellation.
                  </p>
                  <p className="text-sm text-red-700 dark:text-red-300 mt-2">
                    <strong>Time remaining:</strong> {validation.hoursRemaining.toFixed(1)} hours until booking start
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800 border rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
                <div>
                  <h5 className="font-medium text-red-800 dark:text-red-200">Error</h5>
                  <p className="text-sm text-red-700 dark:text-red-300 mt-1">{error}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          {!showConfirmation ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isProcessing || isValidating}
              >
                Close
              </Button>
              {validation?.canCancel && (
                <Button
                  type="button"
                  variant="destructive"
                  onClick={handleProceedToConfirmation}
                  disabled={isProcessing || isValidating}
                >
                  Proceed to Cancel
                </Button>
              )}
              {error && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={validateCancellation}
                  disabled={isProcessing || isValidating}
                >
                  Retry
                </Button>
              )}
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleBackToValidation}
                disabled={isProcessing}
              >
                Back
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={handleCancelBooking}
                disabled={isProcessing}
              >
                {isProcessing ? "Cancelling..." : "Cancel Booking"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}