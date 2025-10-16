"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, XCircle, AlertTriangle, Calendar, Clock, User, Mail, Phone } from "lucide-react";
import { updateBookingStatus, BookingStatus, Booking } from "@/lib/api";
import { toast } from "sonner";

interface BookingActionModalProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  action: 'approve' | 'decline' | null;
  onBookingUpdated: (booking: Booking) => void;
}

export function BookingActionModal({ 
  isOpen, 
  onClose, 
  booking, 
  action,
  onBookingUpdated 
}: BookingActionModalProps) {
  const [isProcessing, setIsProcessing] = useState(false);

  if (!booking || !action) return null;

  const isApprove = action === 'approve';
  const newStatus = isApprove ? BookingStatus.APPROVED : BookingStatus.DECLINED;
  
  // Format time for display
  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  // Format date for display
  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  // Get status badge variant
  const getStatusBadgeVariant = (status: BookingStatus) => {
    switch (status) {
      case BookingStatus.PENDING:
        return 'secondary';
      case BookingStatus.APPROVED:
        return 'default';
      case BookingStatus.DECLINED:
        return 'destructive';
      case BookingStatus.CANCELLED:
        return 'outline';
      case BookingStatus.COMPLETED:
        return 'default';
      default:
        return 'secondary';
    }
  };

  // Handle action execution
  const handleExecuteAction = async () => {
    if (!booking) return;

    try {
      setIsProcessing(true);

      // Optimistic update - update UI immediately
      const optimisticUpdate: Booking = {
        ...booking,
        status: newStatus,
        updatedAt: new Date().toISOString(),
      };

      // Update UI optimistically
      onBookingUpdated(optimisticUpdate);

      // Make API call
      const updatedBooking = await updateBookingStatus(booking.id, { status: newStatus });
      
      // Update with actual response
      onBookingUpdated(updatedBooking);
      
      // Close modal
      onClose();

      // Show success message
      const actionText = isApprove ? 'approved' : 'declined';
      toast.success(`Booking for ${booking.customerName} has been ${actionText} successfully`);
    } catch (error) {
      console.error(`Error ${action} booking:`, error);
      
      // Revert optimistic update on error
      onBookingUpdated(booking);
      
      const errorMessage = error instanceof Error ? error.message : `Failed to ${action} booking`;
      toast.error(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle modal close
  const handleClose = () => {
    if (isProcessing) return; // Prevent closing while processing
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isApprove ? (
              <>
                <CheckCircle className="h-5 w-5 text-green-600" />
                Approve Booking
              </>
            ) : (
              <>
                <XCircle className="h-5 w-5 text-red-600" />
                Decline Booking
              </>
            )}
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
              <div className="h-4 w-4 rounded bg-blue-100 dark:bg-blue-900 flex items-center justify-center flex-shrink-0">
                <div className="h-2 w-2 rounded bg-blue-600"></div>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium break-words">{booking.service.name}</p>
                <p className="text-sm text-muted-foreground">
                  {booking.service.durationMin} minutes • ${booking.service.price}
                </p>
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

            {/* Current Status */}
            <div className="flex items-center justify-between pt-2 border-t">
              <span className="text-sm text-muted-foreground">Current Status:</span>
              <Badge variant={getStatusBadgeVariant(booking.status)}>
                {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
              </Badge>
            </div>
          </div>

          {/* Action Confirmation */}
          <div className={`border rounded-lg p-4 ${
            isApprove 
              ? 'border-green-200 bg-green-50 dark:bg-green-950/20 dark:border-green-800' 
              : 'border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800'
          }`}>
            <div className="flex items-start gap-3">
              {isApprove ? (
                <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
              ) : (
                <XCircle className="h-5 w-5 text-red-600 mt-0.5" />
              )}
              <div>
                <h5 className={`font-medium ${
                  isApprove 
                    ? 'text-green-800 dark:text-green-200' 
                    : 'text-red-800 dark:text-red-200'
                }`}>
                  {isApprove ? 'Approve this booking?' : 'Decline this booking?'}
                </h5>
                <p className={`text-sm mt-1 ${
                  isApprove 
                    ? 'text-green-700 dark:text-green-300' 
                    : 'text-red-700 dark:text-red-300'
                }`}>
                  {isApprove 
                    ? `This will confirm the appointment for ${booking.customerName}. They will be notified of the approval.`
                    : `This will decline the appointment request from ${booking.customerName}. They will be notified of the decline.`
                  }
                </p>
              </div>
            </div>
          </div>

          {/* Additional Info */}
          {!isApprove && (
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 mt-0.5" />
                <div>
                  <h5 className="font-medium text-amber-800 dark:text-amber-200">Note</h5>
                  <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                    Declining this booking will free up the time slot for other customers. 
                    Consider reaching out to the customer if you need to reschedule instead.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isProcessing}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={isApprove ? "default" : "destructive"}
            onClick={handleExecuteAction}
            disabled={isProcessing}
          >
            {isProcessing 
              ? (isApprove ? "Approving..." : "Declining...") 
              : (isApprove ? "Approve Booking" : "Decline Booking")
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}