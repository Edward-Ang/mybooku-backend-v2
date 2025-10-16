import { useState, useCallback, useRef } from 'react';
import {
  getTodaysUpcomingBookings,
  getFutureBookings,
  getPastBookings,
  BookingStatus,
  Booking
} from '@/lib/api';
import { PaymentStatus } from '@/components/booking/booking-card';
import { useRetry } from '@/hooks/use-retry';
import { subscriptionApi } from '@/lib/subscription-api';
import { LimitType } from '@/types/subscription';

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
  createdAt: Date;
  formattedTimeRange: string;
  isUpcoming: boolean;
  isPast: boolean;
  isToday: boolean;
}

interface LazyBookingsState {
  todaysBookings: BookingDisplay[];
  futureBookings: BookingDisplay[];
  pastBookings: BookingDisplay[];
  loading: {
    today: boolean;
    future: boolean;
    past: boolean;
  };
  loaded: {
    today: boolean;
    future: boolean;
    past: boolean;
  };
  error: string | null;
}

export function useLazyBookings() {
  const [state, setState] = useState<LazyBookingsState>({
    todaysBookings: [],
    futureBookings: [],
    pastBookings: [],
    loading: {
      today: false,
      future: false,
      past: false,
    },
    loaded: {
      today: false,
      future: false,
      past: false,
    },
    error: null,
  });

  // Keep track of active requests to prevent duplicate calls
  const activeRequests = useRef<Set<string>>(new Set());

  // Retry hooks for each API call - these should be stable across renders
  const todayRetry = useRetry(getTodaysUpcomingBookings, { maxAttempts: 3, delay: 1000 });
  const futureRetry = useRetry(getFutureBookings, { maxAttempts: 3, delay: 1000 });
  const pastRetry = useRetry(getPastBookings, { maxAttempts: 3, delay: 1000 });

  const formatTimeRange = (startTime: Date, endTime: Date): string => {
    const formatTime = (date: Date) => {
      return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    };
    return `${formatTime(startTime)} - ${formatTime(endTime)}`;
  };

  const transformBookingData = (bookings: unknown[]): BookingDisplay[] => {
    const now = new Date();

    return bookings.map((booking) => {
      const bookingData = booking as Record<string, unknown> as {
        id: string;
        bookingNumber?: string;
        startTime: string;
        endTime: string;
        customerName?: string;
        customerEmail?: string;
        customerPhone?: string;
        status: BookingStatus;
        paymentStatus?: PaymentStatus;
        createdAt: string;
        user?: {
          firstName?: string;
          lastName?: string;
          email?: string;
          phone?: string;
        };
        service?: {
          name?: string;
        };
      };

      // Parse UTC times from backend
      const startTimeUTC = new Date(bookingData.startTime);
      const endTimeUTC = new Date(bookingData.endTime);
      
      // Convert to local timezone for display and comparison
      const startTime = new Date(startTimeUTC.getTime());
      const endTime = new Date(endTimeUTC.getTime());
      
      // Get local date for comparison
      const localStartDate = new Date(startTime.getFullYear(), startTime.getMonth(), startTime.getDate());
      const localToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

      return {
        id: bookingData.id,
        bookingNumber: bookingData.bookingNumber,
        customerName: bookingData.customerName || `${bookingData.user?.firstName || ''} ${bookingData.user?.lastName || ''}`.trim(),
        customerEmail: bookingData.customerEmail || bookingData.user?.email || '',
        customerPhone: bookingData.customerPhone || bookingData.user?.phone || '',
        serviceName: bookingData.service?.name || 'Unknown Service',
        startTime,
        endTime,
        status: bookingData.status as BookingStatus,
        paymentStatus: (bookingData.paymentStatus as PaymentStatus) || PaymentStatus.UNPAID,
        createdAt: new Date(bookingData.createdAt),
        formattedTimeRange: formatTimeRange(startTime, endTime),
        isUpcoming: endTime > now,
        isPast: endTime <= now,
        isToday: localStartDate.getTime() === localToday.getTime(),
      };
    });
  };

  const loadTodaysBookings = useCallback(async (businessId: string, force = false) => {
    const requestKey = `today-${businessId}`;

    // Skip if request is already in progress
    if (activeRequests.current.has(requestKey)) return;

    try {
      activeRequests.current.add(requestKey);
      setState(prev => {
        // Skip if already loaded and not forcing refresh
        if (prev.loaded.today && !force) return prev;

        return {
          ...prev,
          loading: { ...prev.loading, today: true },
          error: null
        };
      });

      const data = await todayRetry.executeWithRetry(businessId);
      const transformedData = transformBookingData(data);

      // Sort by start time (nearest first)
      const sortedData = transformedData.sort(
        (a, b) => a.startTime.getTime() - b.startTime.getTime()
      );

      setState(prev => ({
        ...prev,
        todaysBookings: sortedData,
        loading: { ...prev.loading, today: false },
        loaded: { ...prev.loaded, today: true }
      }));
    } catch (err) {
      console.error("Error fetching today's bookings:", err);
      setState(prev => ({
        ...prev,
        loading: { ...prev.loading, today: false },
        error: err instanceof Error ? err.message : "Failed to load today's bookings"
      }));
    } finally {
      activeRequests.current.delete(requestKey);
    }
  }, [todayRetry]);

  const loadFutureBookings = useCallback(async (
    businessId: string,
    startDate?: Date,
    endDate?: Date,
    force = false
  ) => {
    const requestKey = `future-${businessId}-${startDate?.toISOString()}-${endDate?.toISOString()}`;

    // Skip if request is already in progress
    if (activeRequests.current.has(requestKey)) return;

    try {
      activeRequests.current.add(requestKey);
      setState(prev => {
        // Skip if already loaded and not forcing refresh (unless dates changed)
        if (prev.loaded.future && !force) return prev;

        return {
          ...prev,
          loading: { ...prev.loading, future: true },
          error: null
        };
      });

      const data = await futureRetry.executeWithRetry(
        businessId,
        startDate?.toISOString(),
        endDate?.toISOString()
      );
      const transformedData = transformBookingData(data);

      // Sort chronologically by start time
      const sortedData = transformedData.sort(
        (a, b) => a.startTime.getTime() - b.startTime.getTime()
      );

      setState(prev => ({
        ...prev,
        futureBookings: sortedData,
        loading: { ...prev.loading, future: false },
        loaded: { ...prev.loaded, future: true }
      }));
    } catch (err) {
      console.error("Error fetching future bookings:", err);
      setState(prev => ({
        ...prev,
        loading: { ...prev.loading, future: false },
        error: err instanceof Error ? err.message : "Failed to load future bookings"
      }));
    } finally {
      activeRequests.current.delete(requestKey);
    }
  }, [futureRetry]);

  const loadPastBookings = useCallback(async (
    businessId: string,
    startDate?: Date,
    endDate?: Date,
    force = false
  ) => {
    const requestKey = `past-${businessId}-${startDate?.toISOString()}-${endDate?.toISOString()}`;

    // Skip if request is already in progress
    if (activeRequests.current.has(requestKey)) return;

    try {
      activeRequests.current.add(requestKey);
      setState(prev => {
        // Skip if already loaded and not forcing refresh (unless dates changed)
        if (prev.loaded.past && !force) return prev;

        return {
          ...prev,
          loading: { ...prev.loading, past: true },
          error: null
        };
      });

      // Check booking history limit before making the request
      let limitedStartDate = startDate;
      try {
        const historyLimit = await subscriptionApi.checkBookingHistoryLimit();
        if (!historyLimit.unlimited && historyLimit.historyDays !== null) {
          const now = new Date();
          const maxStartDate = new Date(now.getTime() - historyLimit.historyDays * 24 * 60 * 60 * 1000);

          // Apply the more restrictive date (either user-selected or subscription limit)
          if (!limitedStartDate || maxStartDate > limitedStartDate) {
            limitedStartDate = maxStartDate;
          }
        }
      } catch (limitError) {
        console.warn('Failed to check booking history limit, proceeding without restriction:', limitError);
      }

      const data = await pastRetry.executeWithRetry(
        businessId,
        limitedStartDate?.toISOString(),
        endDate?.toISOString()
      );
      const transformedData = transformBookingData(data);

      // Sort by start time (most recent first)
      const sortedData = transformedData.sort(
        (a, b) => b.startTime.getTime() - a.startTime.getTime()
      );

      setState(prev => ({
        ...prev,
        pastBookings: sortedData,
        loading: { ...prev.loading, past: false },
        loaded: { ...prev.loaded, past: true }
      }));
    } catch (err) {
      console.error("Error fetching past bookings:", err);
      setState(prev => ({
        ...prev,
        loading: { ...prev.loading, past: false },
        error: err instanceof Error ? err.message : "Failed to load past bookings"
      }));
    } finally {
      activeRequests.current.delete(requestKey);
    }
  }, [pastRetry]);

  const updateBookingInState = useCallback((updatedBooking: Booking) => {
    const updateBookingInList = (bookings: BookingDisplay[]): BookingDisplay[] => {
      return bookings.map(booking => {
        if (booking.id === updatedBooking.id) {
          return {
            ...booking,
            status: updatedBooking.status,
          };
        }
        return booking;
      });
    };

    setState(prev => ({
      ...prev,
      todaysBookings: updateBookingInList(prev.todaysBookings),
      futureBookings: updateBookingInList(prev.futureBookings),
      pastBookings: updateBookingInList(prev.pastBookings),
    }));
  }, []);

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  const refreshTab = useCallback((tab: 'today' | 'future' | 'past', businessId: string, dateRange?: { start?: Date; end?: Date }) => {
    switch (tab) {
      case 'today':
        return loadTodaysBookings(businessId, true);
      case 'future':
        return loadFutureBookings(businessId, dateRange?.start, dateRange?.end, true);
      case 'past':
        return loadPastBookings(businessId, dateRange?.start, dateRange?.end, true);
    }
  }, [loadTodaysBookings, loadFutureBookings, loadPastBookings]);

  const retryLastFailedRequest = useCallback((tab: 'today' | 'future' | 'past') => {
    switch (tab) {
      case 'today':
        todayRetry.reset();
        break;
      case 'future':
        futureRetry.reset();
        break;
      case 'past':
        pastRetry.reset();
        break;
    }
  }, [todayRetry, futureRetry, pastRetry]);

  return {
    ...state,
    loadTodaysBookings,
    loadFutureBookings,
    loadPastBookings,
    updateBookingInState,
    clearError,
    refreshTab,
    retryLastFailedRequest,
    retryState: {
      today: { isRetrying: todayRetry.isRetrying, attempts: todayRetry.attempts },
      future: { isRetrying: futureRetry.isRetrying, attempts: futureRetry.attempts },
      past: { isRetrying: pastRetry.isRetrying, attempts: pastRetry.attempts },
    },
  };
}