import { useState, useCallback } from 'react';
import { createStaffBooking, StaffCreateBookingData, BookingWithTimeZone } from '@/lib/api';
import { useRetry } from '@/hooks/use-retry';
import { useSubscription } from '@/contexts/subscription-context';
import { LimitType } from '@/types/subscription';
import { toast } from 'sonner';

interface UseCreateStaffBookingState {
  loading: boolean;
  error: string | null;
  lastCreatedBooking: BookingWithTimeZone | null;
}

export function useCreateStaffBooking() {
  const [state, setState] = useState<UseCreateStaffBookingState>({
    loading: false,
    error: null,
    lastCreatedBooking: null,
  });

  const { checkLimit, incrementUsage } = useSubscription();

  // Retry hook for API calls
  const retry = useRetry(createStaffBooking, { maxAttempts: 2, delay: 1000 });

  const createBooking = useCallback(async (
    businessId: string,
    bookingData: Omit<StaffCreateBookingData, 'businessId'>
  ): Promise<BookingWithTimeZone | null> => {
    try {
      setState(prev => ({
        ...prev,
        loading: true,
        error: null
      }));

      // Check booking per month limit before creating the booking
      const limitCheck = await checkLimit(LimitType.BOOKINGS_PER_MONTH, businessId);
      if (!limitCheck.allowed) {
        const message = limitCheck.message || 'Monthly booking limit exceeded';
        toast.error('Booking Limit Reached', {
          description: `${message}. Upgrade your plan to create more bookings.`,
          duration: 5000,
        });
        throw new Error(message);
      }

      const fullBookingData: StaffCreateBookingData = {
        ...bookingData,
        businessId
      };

      const booking = await retry.executeWithRetry(businessId, fullBookingData);

      // Increment usage count after successful booking creation
      try {
        await incrementUsage(LimitType.BOOKINGS_PER_MONTH, businessId, 1);
      } catch (usageError) {
        // Log the error but don't fail the booking creation
        console.warn('Failed to increment booking usage count:', usageError);
      }

      setState(prev => ({
        ...prev,
        loading: false,
        lastCreatedBooking: booking,
        error: null
      }));

      toast.success('Booking Created', {
        description: `Booking for ${bookingData.customerName} has been successfully created.`,
        duration: 4000,
      });

      return booking;
    } catch (err) {
      console.error("Error creating staff booking:", err);
      const errorMessage = err instanceof Error ? err.message : "Failed to create booking";
      
      setState(prev => ({
        ...prev,
        loading: false,
        error: errorMessage
      }));

      return null;
    }
  }, [retry, checkLimit]);

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  const clearLastBooking = useCallback(() => {
    setState(prev => ({ ...prev, lastCreatedBooking: null }));
  }, []);

  const retryLastFailedRequest = useCallback(() => {
    retry.reset();
  }, [retry]);

  // Helper function to validate booking data before submission
  const validateBookingData = useCallback((data: Omit<StaffCreateBookingData, 'businessId'>): string[] => {
    const errors: string[] = [];

    if (!data.serviceId?.trim()) {
      errors.push('Service is required');
    }

    if (!data.customerName?.trim()) {
      errors.push('Customer name is required');
    }

    if (!data.customerEmail?.trim()) {
      errors.push('Customer email is required');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.customerEmail)) {
      errors.push('Customer email is invalid');
    }

    if (!data.customerPhone?.trim()) {
      errors.push('Customer phone is required');
    }

    if (!data.startTime) {
      errors.push('Start time is required');
    }

    if (!data.endTime) {
      errors.push('End time is required');
    }

    if (data.startTime && data.endTime) {
      const startTime = new Date(data.startTime);
      const endTime = new Date(data.endTime);
      
      if (startTime >= endTime) {
        errors.push('End time must be after start time');
      }

      if (startTime < new Date()) {
        errors.push('Booking time cannot be in the past');
      }
    }

    return errors;
  }, []);

  return {
    ...state,
    createBooking,
    clearError,
    clearLastBooking,
    retryLastFailedRequest,
    validateBookingData,
    retryState: {
      isRetrying: retry.isRetrying,
      attempts: retry.attempts,
    },
  };
}