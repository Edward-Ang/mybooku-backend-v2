"use client";

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calendar, Clock, User, Mail, Phone, AlertCircle, CheckCircle } from "lucide-react";
import { Service, TimeSlot, BookingWithTimeZone } from "@/lib/api";
import { useCreateStaffBooking } from "@/hooks/use-create-staff-booking";
import { useBusinessContext } from "@/contexts/business-context";
import { useTimeZone, useBusinessTimeZone } from "@/contexts/timezone-context";
import { useSubscription, useLimitStatus } from "@/contexts/subscription-context";
import { LimitType } from "@/types/subscription";
import { BookingConfirmationModal } from "@/components/booking/booking-confirmation-modal";

interface BookingCreationModalProps {
  isOpen: boolean;
  onClose: () => void;
  service: Service;
  selectedSlot: TimeSlot;
  onBookingCreated: (booking: BookingWithTimeZone) => void;
}

interface CustomerForm {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
}

export function BookingCreationModal({
  isOpen,
  onClose,
  service,
  selectedSlot,
  onBookingCreated
}: BookingCreationModalProps) {
  const { selectedBusiness } = useBusinessContext();
  const { createBooking, loading, error, validateBookingData, clearError } = useCreateStaffBooking();
  const bookingLimitStatus = useLimitStatus(LimitType.BOOKINGS_PER_MONTH);

  const [customerForm, setCustomerForm] = useState<CustomerForm>({
    customerName: '',
    customerEmail: '',
    customerPhone: ''
  });

  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingWithTimeZone | null>(null);
  const [showConfirmation, setShowConfirmation] = useState(false);

  // Get timezone context for formatting and booking creation
  const { formatTime, formatTimeZoneAbbr, userTimeZone } = useTimeZone();
  const { formatTimeWithBusinessZone, hasDifferentTimeZones } = useBusinessTimeZone();

  const handleInputChange = useCallback((field: keyof CustomerForm, value: string) => {
    setCustomerForm(prev => ({ ...prev, [field]: value }));
    // Clear validation errors when user starts typing
    if (validationErrors.length > 0) {
      setValidationErrors([]);
    }
    if (error) {
      clearError();
    }
  }, [validationErrors.length, error, clearError]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedBusiness?.id) {
      setValidationErrors(['No business selected']);
      return;
    }

    const bookingData = {
      serviceId: service.id,
      customerName: customerForm.customerName,
      customerEmail: customerForm.customerEmail,
      customerPhone: customerForm.customerPhone,
      startTime: selectedSlot.startTime.toISOString(),
      endTime: selectedSlot.endTime.toISOString(),
      userTimeZone: userTimeZone,
      businessTimeZone: selectedBusiness.timeZone
    };

    // Validate form data
    const errors = validateBookingData(bookingData);
    if (errors.length > 0) {
      setValidationErrors(errors);
      return;
    }

    setIsSubmitting(true);
    try {
      const booking = await createBooking(selectedBusiness.id, bookingData);
      if (booking) {
        setConfirmedBooking(booking);
        setShowConfirmation(true);
        onBookingCreated(booking);
        // Reset form
        setCustomerForm({
          customerName: '',
          customerEmail: '',
          customerPhone: ''
        });
      }
    } catch {
      // Error is handled by the hook
    } finally {
      setIsSubmitting(false);
    }
  }, [
    selectedBusiness?.id,
    selectedBusiness?.timeZone,
    service.id,
    customerForm,
    selectedSlot,
    userTimeZone,
    validateBookingData,
    createBooking,
    onBookingCreated
  ]);

  const handleClose = useCallback(() => {
    if (!isSubmitting) {
      setCustomerForm({
        customerName: '',
        customerEmail: '',
        customerPhone: ''
      });
      setValidationErrors([]);
      setConfirmedBooking(null);
      setShowConfirmation(false);
      clearError();
      onClose();
    }
  }, [isSubmitting, clearError, onClose]);

  const handleConfirmationClose = useCallback(() => {
    setShowConfirmation(false);
    setConfirmedBooking(null);
    handleClose();
  }, [handleClose]);

  const formatTimeDisplay = (date: Date): string => {
    return formatTime(date, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZoneName: undefined
    });
  };

  const formatDateDisplay = (date: Date): string => {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(date);
  };

  // Helper to check if slot crosses midnight (end time is on next day)
  const slotCrossesMidnight = (): boolean => {
    const startDate = new Date(selectedSlot.startTime);
    const endDate = new Date(selectedSlot.endTime);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);
    return endDate.getTime() > startDate.getTime();
  };

  // Get formatted date-time string for cross-midnight slots
  const getFormattedDateTime = (): string => {
    if (slotCrossesMidnight()) {
      return `${formatDateDisplay(selectedSlot.startTime)} at ${formatTimeDisplay(selectedSlot.startTime)} - ${formatDateDisplay(selectedSlot.endTime)} at ${formatTimeDisplay(selectedSlot.endTime)}`;
    }
    return `${formatDateDisplay(selectedSlot.startTime)} at ${formatTimeDisplay(selectedSlot.startTime)} - ${formatTimeDisplay(selectedSlot.endTime)}`;
  };

  return (
    <>
      <Dialog open={isOpen && !showConfirmation} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Create Booking
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Booking Details Summary */}
            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                <span className="font-medium break-words flex-1 min-w-0">{service.name}</span>
              </div>
              <div className="flex gap-3 text-sm text-muted-foreground">
                <div className="flex items-start justify-center pt-0.5">
                  <Clock className="h-4 w-4" />
                </div>
                <div className="flex flex-col flex-1 gap-1">
                  <span>
                    {getFormattedDateTime()} {formatTimeZoneAbbr()}
                  </span>
                  {slotCrossesMidnight() && (
                    <span className="text-xs text-blue-600 dark:text-blue-400">
                      ⏰ This appointment crosses midnight
                    </span>
                  )}
                  {hasDifferentTimeZones && (
                    <span className="text-xs text-muted-foreground">
                      Business time: {formatTimeWithBusinessZone(selectedSlot.startTime)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center rounded-md bg-blue-50 dark:bg-blue-900/30 px-2 py-1 text-xs font-medium text-blue-700 dark:text-blue-300 ring-1 ring-inset ring-blue-700/10 dark:ring-blue-300/20">
                  {service.durationMin} minutes
                </span>
                {service.price && (
                  <span className="inline-flex items-center rounded-md bg-green-50 dark:bg-green-900/30 px-2 py-1 text-xs font-medium text-green-700 dark:text-green-300 ring-1 ring-inset ring-green-700/10 dark:ring-green-300/20">
                    Price: ${Number(service.price).toFixed(2)}
                  </span>
                )}
              </div>
            </div>

            {/* Subscription Limit Status */}
            {!bookingLimitStatus.isUnlimited && (
              <div className={`bg-muted/30 rounded-lg p-3 border ${bookingLimitStatus.isLimitReached ? 'border-destructive/50' :
                  bookingLimitStatus.usagePercentage > 80 ? 'border-yellow-500/50' : 'border-muted'
                }`}>
                <div className="flex items-center gap-2 text-sm">
                  <AlertCircle className={`h-4 w-4 ${bookingLimitStatus.isLimitReached ? 'text-destructive' :
                      bookingLimitStatus.usagePercentage > 80 ? 'text-yellow-600' : 'text-muted-foreground'
                    }`} />
                  <span className="font-medium">
                    Monthly Booking Limit: {bookingLimitStatus.currentUsage}/{bookingLimitStatus.limitValue}
                  </span>
                </div>
                {bookingLimitStatus.isLimitReached && (
                  <p className="text-xs text-destructive mt-1">
                    You've reached your monthly booking limit. Upgrade your plan to create more bookings.
                  </p>
                )}
                {!bookingLimitStatus.isLimitReached && bookingLimitStatus.usagePercentage > 80 && (
                  <p className="text-xs text-yellow-600 mt-1">
                    You're approaching your monthly booking limit ({Math.round(bookingLimitStatus.usagePercentage)}% used).
                  </p>
                )}
              </div>
            )}

            {/* Customer Information Form */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="customerName" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  Customer Name *
                </Label>
                <Input
                  id="customerName"
                  type="text"
                  value={customerForm.customerName}
                  onChange={(e) => handleInputChange('customerName', e.target.value)}
                  placeholder="Enter customer's full name"
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="customerEmail" className="flex items-center gap-2">
                  <Mail className="h-4 w-4" />
                  Customer Email *
                </Label>
                <Input
                  id="customerEmail"
                  type="email"
                  value={customerForm.customerEmail}
                  onChange={(e) => handleInputChange('customerEmail', e.target.value)}
                  placeholder="customer@example.com"
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="customerPhone" className="flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  Customer Phone *
                </Label>
                <Input
                  id="customerPhone"
                  type="tel"
                  value={customerForm.customerPhone}
                  onChange={(e) => handleInputChange('customerPhone', e.target.value)}
                  placeholder="(555) 123-4567"
                  disabled={isSubmitting}
                  required
                />
              </div>
            </div>

            {/* Error Display */}
            {(validationErrors.length > 0 || error) && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {validationErrors.length > 0 ? (
                    <ul className="list-disc list-inside space-y-1">
                      {validationErrors.map((err, index) => (
                        <li key={index}>{err}</li>
                      ))}
                    </ul>
                  ) : (
                    error
                  )}
                </AlertDescription>
              </Alert>
            )}

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || loading || bookingLimitStatus.isLimitReached}
                className="gap-2"
              >
                {isSubmitting || loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current" />
                    Creating...
                  </>
                ) : bookingLimitStatus.isLimitReached ? (
                  <>
                    <AlertCircle className="h-4 w-4" />
                    Limit Reached
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-4 w-4" />
                    Create Booking
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Booking Confirmation Modal */}
      {confirmedBooking && selectedBusiness && (
        <BookingConfirmationModal
          isOpen={showConfirmation}
          onClose={handleConfirmationClose}
          booking={confirmedBooking}
          serviceName={service.name}
          businessName={selectedBusiness.name}
          businessAddress={`${selectedBusiness.streetAddress}, ${selectedBusiness.city}, ${selectedBusiness.stateProvince} ${selectedBusiness.postalCode}`}
        />
      )}
    </>
  );
}