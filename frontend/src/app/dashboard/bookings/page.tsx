"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Calendar, Clock, AlertCircle } from "lucide-react";
import { BookingCard } from "@/components/booking/booking-card";
import { MinimalisticBookingCard } from "@/components/booking/minimalistic-booking-card";
import { BookingListSkeleton } from "@/components/booking/booking-card-skeleton";
import { DateRangeFilter } from "@/components/booking/date-range-filter";
import { BookingsSearchAndFilter } from "@/components/booking/bookings-search-and-filter";
import { EmergencyCancellationModal } from "@/components/common/emergency-cancellation-modal";
import { HourlyBookingGroups } from "@/components/booking/hourly-booking-groups";
import { BookingStatus, Booking, ServicePaymentOption, validateCancellationEligibility, cancelBookingEmergency } from "@/lib/api";
import { useBookingBadge } from "@/contexts/booking-badge-context";
import { useBusinessContext } from "@/contexts/business-context";
import { useLazyBookings, BookingDisplay } from "@/hooks/use-lazy-bookings";
import { useBookingsSearchFilter } from "@/hooks/use-bookings-search-filter";
import { useSubscription, useLimitStatus } from "@/contexts/subscription-context";
import { LimitType } from "@/types/subscription";
import { ErrorBoundary } from "@/components/common/error-boundary";
import { ErrorDisplay, EmptyStateWithError } from "@/components/common/error-display";
import { EmptyStateGuard } from "@/components/common/empty-state-guard";
import { BusinessSwitchingSkeleton } from "@/components/common/dashboard-skeleton";
import { DailyBookingGroups } from "@/components/booking/daily-booking-groups";
import Link from "next/link";

interface DateFilters {
  future: { start?: Date; end?: Date };
  past: { start?: Date; end?: Date };
}

export default function BookingsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { refreshCount } = useBookingBadge();
  const { selectedBusiness, isSwitching } = useBusinessContext();
  const { subscription } = useSubscription();
  const bookingLimitStatus = useLimitStatus(LimitType.BOOKINGS_PER_MONTH);

  // Get initial tab from URL params, default to 'today'
  const initialTab = (searchParams.get('tab') as 'today' | 'future' | 'past') || 'today';

  // Use lazy loading hook
  const {
    todaysBookings,
    futureBookings,
    pastBookings,
    loading,
    error: bookingsError,
    loadTodaysBookings,
    loadFutureBookings,
    loadPastBookings,
    updateBookingInState,
    clearError,
    refreshTab,
    retryState,
  } = useLazyBookings();

  // Use search and filter hook
  const {
    updateSearchTerm,
    updateStatusFilter,
    clearFilters,
    getTabFilterState,
    getFilteredBookings,
    getResultsCount
  } = useBookingsSearchFilter();

  const [activeTab, setActiveTab] = useState<'today' | 'future' | 'past'>(initialTab);
  const [dateFilters, setDateFilters] = useState<DateFilters>({
    future: {},
    past: {},
  });
  const [user, setUser] = useState<{ name: string; email: string; role: string; id: string } | null>(null);

  // Get booking history limit from subscription
  const historyLimit = subscription?.plan.limits.find(l => l.limitType === LimitType.BOOKING_HISTORY_DAYS);
  const hasHistoryLimit = historyLimit && historyLimit.limitValue !== null;

  // Get current filter states for each tab
  const todayFilterState = getTabFilterState('today');
  const futureFilterState = getTabFilterState('future');
  const pastFilterState = getTabFilterState('past');

  // Emergency cancellation modal state
  const [cancellationModalState, setCancellationModalState] = useState<{
    isOpen: boolean;
    booking: BookingDisplay | null;
  }>({
    isOpen: false,
    booking: null,
  });

  // Use refs to track if we've attempted to load data for each tab to prevent loops
  const loadAttempted = useRef({
    future: false,
    past: false
  });



  useEffect(() => {
    // Get user from localStorage (client-side only)
    if (typeof window !== 'undefined') {
      const userData = localStorage.getItem("user");
      if (userData) {
        setUser(JSON.parse(userData));
      }
    }
  }, []); // Only run once on mount

  // Separate effect for loading data when tab changes
  useEffect(() => {
    if (!selectedBusiness?.id) return;

    switch (activeTab) {
      case 'today':
        loadTodaysBookings(selectedBusiness.id);
        break;
      case 'future':
        if (!loadAttempted.current.future) {
          loadAttempted.current.future = true;
          // Let the DateRangeFilter component handle the default preset
          // Don't set specific dates here - the filter will trigger the load
        }
        break;
      case 'past':
        if (!loadAttempted.current.past) {
          loadAttempted.current.past = true;
          // Let the DateRangeFilter component handle the default preset
          // Don't set specific dates here - the filter will trigger the load
        }
        break;
    }
  }, [selectedBusiness?.id, activeTab, loadTodaysBookings, loadFutureBookings, loadPastBookings]);

  const handleTabChange = useCallback((value: string) => {
    const newTab = value as 'today' | 'future' | 'past';
    setActiveTab(newTab);

    // Update URL to reflect the current tab
    const params = new URLSearchParams(searchParams.toString());
    if (newTab === 'today') {
      params.delete('tab'); // Default tab, no need to show in URL
    } else {
      params.set('tab', newTab);
    }

    const newUrl = params.toString() ? `?${params.toString()}` : '/dashboard/bookings';
    router.replace(newUrl, { scroll: false });
  }, [searchParams, router]);

  const handleFutureDateFilterChange = useCallback((startDate?: Date, endDate?: Date) => {
    if (!selectedBusiness?.id) return;

    // Only update if we have actual dates or if we're clearing
    if (startDate && endDate) {
      setDateFilters(prev => ({
        ...prev,
        future: { start: startDate, end: endDate }
      }));

      loadFutureBookings(selectedBusiness.id, startDate, endDate, true);
    } else if (!startDate && !endDate) {
      // Clearing filters
      setDateFilters(prev => ({
        ...prev,
        future: {}
      }));
    }
  }, [selectedBusiness?.id, loadFutureBookings]);

  const handlePastDateFilterChange = useCallback((startDate?: Date, endDate?: Date) => {
    if (!selectedBusiness?.id) return;

    // Only update if we have actual dates or if we're clearing
    if (startDate && endDate) {
      setDateFilters(prev => ({
        ...prev,
        past: { start: startDate, end: endDate }
      }));

      loadPastBookings(selectedBusiness.id, startDate, endDate, true);
    } else if (!startDate && !endDate) {
      // Clearing filters
      setDateFilters(prev => ({
        ...prev,
        past: {}
      }));
    }
  }, [selectedBusiness?.id, loadPastBookings]);

  // Convert BookingDisplay to Booking for modal
  const convertToBooking = (bookingDisplay: BookingDisplay): Booking => {
    return {
      id: bookingDisplay.id,
      businessId: selectedBusiness?.id || '',
      serviceId: '', // This would need to be included in the API response
      customerName: bookingDisplay.customerName,
      customerEmail: bookingDisplay.customerEmail,
      customerPhone: bookingDisplay.customerPhone,
      startTime: bookingDisplay.startTime.toISOString(),
      endTime: bookingDisplay.endTime.toISOString(),
      status: bookingDisplay.status,
      paymentStatus: bookingDisplay.paymentStatus,
      createdAt: bookingDisplay.createdAt.toISOString(),
      updatedAt: bookingDisplay.createdAt.toISOString(),
      service: {
        id: '',
        name: bookingDisplay.serviceName,
        durationMin: 0,
        paymentOption: ServicePaymentOption.PREPAID, // Default value for mock data
        price: 0,
      },
    };
  };

  const handleBookingUpdated = useCallback((updatedBooking: Booking) => {
    updateBookingInState(updatedBooking);
    // Refresh badge count after any booking status update
    refreshCount();
  }, [updateBookingInState, refreshCount]);

  // Get filtered bookings for each tab
  const filteredTodaysBookings = getFilteredBookings('today', todaysBookings);
  const filteredFutureBookings = getFilteredBookings('future', futureBookings);
  const filteredPastBookings = getFilteredBookings('past', pastBookings);

  // Get results counts for each tab
  const todayResultsCount = getResultsCount('today', todaysBookings);
  const futureResultsCount = getResultsCount('future', futureBookings);
  const pastResultsCount = getResultsCount('past', pastBookings);

  // Handle emergency cancellation
  const handleCancelBooking = useCallback((booking: BookingDisplay) => {
    setCancellationModalState({
      isOpen: true,
      booking,
    });
  }, []);

  const handleCancellationModalClose = useCallback(() => {
    setCancellationModalState({
      isOpen: false,
      booking: null,
    });
  }, []);

  const handleBookingCancelled = useCallback((cancelledBooking: BookingDisplay) => {
    // Update the booking in state with cancelled status
    const updatedBooking: Booking = {
      ...convertToBooking(cancelledBooking),
      status: BookingStatus.CANCELLED,
    };
    updateBookingInState(updatedBooking);
    refreshCount();
  }, [updateBookingInState, refreshCount]);

  // Show business switching skeleton when switching businesses
  if (isSwitching) {
    return (
      <ErrorBoundary>
        <EmptyStateGuard>
          <BusinessSwitchingSkeleton />
        </EmptyStateGuard>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <EmptyStateGuard>
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">Bookings</h1>
              {user && (
                <p className="text-muted-foreground">Manage your appointments and schedule</p>
              )}
            </div>
          </div>

          {/* Error Display */}
          {bookingsError && (
            <ErrorDisplay
              error={bookingsError}
              onRetry={() => {
                clearError();
                if (selectedBusiness?.id) {
                  refreshTab(activeTab, selectedBusiness.id,
                    activeTab === 'future' ? dateFilters.future :
                      activeTab === 'past' ? dateFilters.past : undefined
                  );
                }
              }}
              onDismiss={clearError}
              isRetrying={retryState[activeTab]?.isRetrying}
              retryAttempts={retryState[activeTab]?.attempts}
              showDetails={true}
            />
          )}

          {/* Main Content */}
          <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="today">
                Today ({filteredTodaysBookings.length}{todaysBookings.length !== filteredTodaysBookings.length ? `/${todaysBookings.length}` : ''})
              </TabsTrigger>
              <TabsTrigger value="future">
                Future ({filteredFutureBookings.length}{futureBookings.length !== filteredFutureBookings.length ? `/${futureBookings.length}` : ''})
              </TabsTrigger>
              <TabsTrigger value="past">
                Past ({filteredPastBookings.length}{pastBookings.length !== filteredPastBookings.length ? `/${pastBookings.length}` : ''})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="today" className="mt-6">
              {/* Search and Filter for Today's bookings */}
              <div className="mb-4">
                <BookingsSearchAndFilter
                  searchTerm={todayFilterState.searchTerm}
                  statusFilter={todayFilterState.statusFilter}
                  onSearchChange={(searchTerm) => updateSearchTerm('today', searchTerm)}
                  onStatusChange={(status) => updateStatusFilter('today', status)}
                  onClearFilters={() => clearFilters('today')}
                  loading={loading.today}
                  resultsCount={todayResultsCount}
                />
              </div>

              {/* Booking Limit Status Alert */}
              {!bookingLimitStatus.isUnlimited && (
                <div className={`mb-6 bg-muted/30 rounded-lg p-3 border ${
                  bookingLimitStatus.isLimitReached ? 'border-destructive/50' :
                  bookingLimitStatus.usagePercentage > 80 ? 'border-yellow-500/50' : 'border-muted'
                }`}>
                  <div className="flex items-center gap-2 text-sm">
                    <AlertCircle className={`h-4 w-4 ${
                      bookingLimitStatus.isLimitReached ? 'text-destructive' :
                      bookingLimitStatus.usagePercentage > 80 ? 'text-yellow-600' : 'text-muted-foreground'
                    }`} />
                    <span className="font-medium">
                      Monthly Booking Limit: {bookingLimitStatus.currentUsage}/{bookingLimitStatus.limitValue}
                    </span>
                  </div>
                  {bookingLimitStatus.isLimitReached && (
                    <p className="text-xs text-destructive mt-1">
                      You've reached your monthly booking limit. <Link href="/upgrade" className="underline hover:text-destructive/80">Upgrade your plan</Link> to create more bookings.
                    </p>
                  )}
                  {!bookingLimitStatus.isLimitReached && bookingLimitStatus.usagePercentage > 80 && (
                    <p className="text-xs text-yellow-600 mt-1">
                      You're approaching your monthly booking limit ({Math.round(bookingLimitStatus.usagePercentage)}% used). Consider <Link href="/upgrade" className="underline hover:text-yellow-600/80">upgrading your plan</Link>.
                    </p>
                  )}
                </div>
              )}

              {loading.today ? (
                <BookingListSkeleton count={3} />
              ) : todaysBookings.length === 0 ? (
                // Empty state for today's bookings
                <EmptyStateWithError
                  title="No upcoming bookings today"
                  description="You have no more appointments scheduled for today. Enjoy your free time!"
                  icon={Clock}
                  error={bookingsError && activeTab === 'today' ? bookingsError : undefined}
                  onRetry={bookingsError && selectedBusiness?.id ? () => {
                    clearError();
                    loadTodaysBookings(selectedBusiness.id, true);
                  } : undefined}
                  isRetrying={retryState.today?.isRetrying}
                />
              ) : filteredTodaysBookings.length === 0 ? (
                // No results after filtering
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No bookings found</h3>
                  <p className="text-muted-foreground">
                    No bookings match your current filters. Try adjusting your search or filter criteria.
                  </p>
                </div>
              ) : (
                // Today's bookings grouped by time slots
                <HourlyBookingGroups
                  bookings={filteredTodaysBookings}
                  onCancelBooking={handleCancelBooking}
                  isLoading={loading.today}
                  showActions={true}
                />
              )}
            </TabsContent>

            <TabsContent value="future" className="mt-6">
              {/* Search and Filter for Future bookings */}
              <div className="mb-6 space-y-4">
                <BookingsSearchAndFilter
                  searchTerm={futureFilterState.searchTerm}
                  statusFilter={futureFilterState.statusFilter}
                  onSearchChange={(searchTerm) => updateSearchTerm('future', searchTerm)}
                  onStatusChange={(status) => updateStatusFilter('future', status)}
                  onClearFilters={() => clearFilters('future')}
                  loading={loading.future}
                  resultsCount={futureResultsCount}
                />

                {/* Date filter for future bookings */}
                <DateRangeFilter
                  value={dateFilters.future}
                  onChange={({ start, end }) => handleFutureDateFilterChange(start, end)}
                  type="future"
                  debounceMs={300}
                />
              </div>

              {loading.future ? (
                <BookingListSkeleton count={5} />
              ) : futureBookings.length === 0 ? (
                // Empty state for future bookings
                <EmptyStateWithError
                  title="No future bookings"
                  description="No appointments scheduled for the selected date range. New bookings will appear here."
                  icon={Calendar}
                  error={bookingsError && activeTab === 'future' ? bookingsError : undefined}
                  onRetry={bookingsError && selectedBusiness?.id ? () => {
                    clearError();
                    loadFutureBookings(selectedBusiness.id, dateFilters.future.start, dateFilters.future.end, true);
                  } : undefined}
                  isRetrying={retryState.future?.isRetrying}
                />
              ) : filteredFutureBookings.length === 0 ? (
                // No results after filtering
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No bookings found</h3>
                  <p className="text-muted-foreground">
                    No bookings match your current filters. Try adjusting your search or filter criteria.
                  </p>
                </div>
              ) : (
                // Future bookings list
                <DailyBookingGroups
                  bookings={filteredFutureBookings}
                  onCancelBooking={handleCancelBooking}
                  isLoading={loading.future}
                  showActions={true}
                  tab="future"
                />
              )}
            </TabsContent>

            <TabsContent value="past" className="mt-6">
              {/* Search and Filter for Past bookings */}
              <div className="mb-6 space-y-4">
                <BookingsSearchAndFilter
                  searchTerm={pastFilterState.searchTerm}
                  statusFilter={pastFilterState.statusFilter}
                  onSearchChange={(searchTerm) => updateSearchTerm('past', searchTerm)}
                  onStatusChange={(status) => updateStatusFilter('past', status)}
                  onClearFilters={() => clearFilters('past')}
                  loading={loading.past}
                  resultsCount={pastResultsCount}
                />

                {/* Booking History Limit Alert */}
                {hasHistoryLimit && (
                  <Alert className="border-border bg-muted/30 flex items-center gap-2 min-h-[48px]">
                    <AlertCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-1" />
                    <AlertDescription className="text-foreground mt-1">
                      <span className="font-medium">History Limited:</span> Your subscription plan provides access to the last{" "}
                      <span className="font-semibold text-primary">{historyLimit?.limitValue} days</span> of booking history.
                      Older bookings are not accessible.{" "}
                      <Link
                        href="/upgrade"
                        className="font-medium text-primary hover:underline cursor-pointer"
                      >
                        Upgrade your plan
                      </Link>{" "}
                      for unlimited history access.
                    </AlertDescription>
                  </Alert>
                )}

                {/* Date filter for past bookings */}
                <DateRangeFilter
                  value={dateFilters.past}
                  onChange={({ start, end }) => handlePastDateFilterChange(start, end)}
                  type="past"
                  debounceMs={300}
                />
              </div>

              {loading.past ? (
                <BookingListSkeleton count={5} />
              ) : pastBookings.length === 0 ? (
                // Empty state for past bookings
                <EmptyStateWithError
                  title="No past bookings"
                  description="No completed appointments found for the selected date range."
                  icon={Calendar}
                  error={bookingsError && activeTab === 'past' ? bookingsError : undefined}
                  onRetry={bookingsError && selectedBusiness?.id ? () => {
                    clearError();
                    loadPastBookings(selectedBusiness.id, dateFilters.past.start, dateFilters.past.end, true);
                  } : undefined}
                  isRetrying={retryState.past?.isRetrying}
                />
              ) : filteredPastBookings.length === 0 ? (
                // No results after filtering
                <div className="text-center py-8">
                  <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No bookings found</h3>
                  <p className="text-muted-foreground">
                    No bookings match your current filters. Try adjusting your search or filter criteria.
                  </p>
                </div>
              ) : (
                // Past bookings list
                <DailyBookingGroups
                  bookings={filteredPastBookings}
                  onCancelBooking={handleCancelBooking}
                  isLoading={loading.past}
                  showActions={true}
                  tab="past"
                />
              )}
            </TabsContent>
          </Tabs>

          {/* Emergency Cancellation Modal */}
          <EmergencyCancellationModal
            isOpen={cancellationModalState.isOpen}
            onClose={handleCancellationModalClose}
            booking={cancellationModalState.booking}
            onBookingCancelled={handleBookingCancelled}
            onValidateCancellation={async (bookingId) => {
              if (!user?.id) throw new Error('User not authenticated');
              return validateCancellationEligibility(bookingId, user.id);
            }}
            onCancelBooking={async (bookingId) => {
              if (!user?.id) throw new Error('User not authenticated');
              return cancelBookingEmergency(bookingId, {
                userId: user.id,
                reason: 'Cancelled by business'
              });
            }}
          />
        </div>
      </EmptyStateGuard>
    </ErrorBoundary>
  );
}