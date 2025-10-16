"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Calendar, Clock, Shield, AlertTriangle, Info, Users } from "lucide-react";
import { useBusinessContext } from "@/contexts/business-context";
import { EmptyStateGuard } from "@/components/common/empty-state-guard";
import { BusinessSwitchingSkeleton } from "@/components/common/dashboard-skeleton";
import { BusinessErrorDisplay } from "@/components/business/business-error-display";
import { ServiceList } from "@/components/service/service-list";
import { TimeSlotGrid } from "@/components/booking/time-slot-grid";
import { Service } from "@/lib/api";
import { useActiveServices } from "@/hooks/use-active-services";
import { useAvailableSlots } from "@/hooks/use-available-slots";
import { useRoleNavigation } from "@/hooks/use-role-navigation";
import { useDefaultDate } from "@/hooks/use-default-date";
import { useAutoRefreshSlots } from "@/hooks/use-auto-refresh-slots";
import { UserRole } from "@/lib/auth";
import { formatPrice } from "@/lib/price-utils";
import { formatDateForAPI, isSameDay } from "@/lib/date-utils";
import { useTimeZone, useBusinessTimeZone } from "@/contexts/timezone-context";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Utility function to validate if a date is within the allowed booking range
// Backend now supports any future date from today onwards
const isDateInValidRange = (date: Date): boolean => {
  const today = new Date();
  const dateOnly = new Date(date);
  dateOnly.setHours(0, 0, 0, 0);
  const todayOnly = new Date(today);
  todayOnly.setHours(0, 0, 0, 0);
  
  return dateOnly >= todayOnly; // Allow any future date from today
};

export default function SchedulePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { selectedBusiness, isSwitching } = useBusinessContext();

  // State management with URL persistence
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [hasUserChangedDate, setHasUserChangedDate] = useState<boolean>(false);
  const [isRefreshingSlots, setIsRefreshingSlots] = useState<boolean>(false);

  // Role-based access control
  const { user, isLoading: roleLoading, isAuthorizedForCurrentRoute } = useRoleNavigation();

  // Default date logic
  const { getDefaultDate } = useDefaultDate();

  // Timezone context for slot loading
  const { userTimeZone } = useTimeZone();
  const { setBBusinessTimeZone } = useBusinessTimeZone();

  // Use the hooks
  const {
    services: activeServices,
    loading: servicesLoading,
    error: servicesError,
    loadActiveServices
  } = useActiveServices();

  const {
    slots: availableSlots,
    unavailableSlots,
    hourlyGroups,
    loading: slotsLoading,
    error: slotsError,
    loadAvailableSlots,
    refresh: refreshSlots
  } = useAvailableSlots();

  // URL state management for selected service
  const updateURL = useCallback((serviceId?: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (serviceId) {
      params.set('service', serviceId);
    } else {
      params.delete('service');
    }
    router.replace(`/dashboard/schedule?${params.toString()}`, { scroll: false });
  }, [router, searchParams]);

  // Initialize selected service from URL
  useEffect(() => {
    const serviceIdFromURL = searchParams.get('service');
    
    if (serviceIdFromURL && activeServices.length > 0) {
      const service = activeServices.find(s => s.id === serviceIdFromURL);
      if (service && service.id !== selectedService?.id) {
        setSelectedService(service);
        
        // Always default to smart date when loading with pre-selected service (requirement 7.3)
        getDefaultDate(selectedBusiness?.id)
          .then(defaultDate => {
            setSelectedDate(defaultDate);
            setHasUserChangedDate(false); // Reset flag since this is initialization
            
            console.log(`Pre-selected service loaded: ${service.name}, default date set to: ${defaultDate.toDateString()}`);
          })
          .catch(error => {
            console.error('Failed to get default date, using today:', error);
            const today = new Date();
            setSelectedDate(today);
            setHasUserChangedDate(false);
          });
      }
    } else if (!serviceIdFromURL && selectedService) {
      // Clear selected service when service parameter is removed from URL
      setSelectedService(null);
    }
  }, [searchParams, activeServices, selectedService?.id, getDefaultDate, selectedBusiness?.id]);

  // Load active services when business is selected and set business timezone
  useEffect(() => {
    if (selectedBusiness?.id) {
      loadActiveServices(selectedBusiness.id);
      
      // Set business timezone for dual timezone display
      if (selectedBusiness.timeZone) {
        setBBusinessTimeZone(selectedBusiness.timeZone);
      }
    }
  }, [selectedBusiness?.id, selectedBusiness?.timeZone, loadActiveServices, setBBusinessTimeZone]);

  // Load available slots when service or date changes
  useEffect(() => {
    if (selectedBusiness?.id && selectedService?.id && isDateInValidRange(selectedDate)) {
      // Load slots for just the selected date - use timezone-safe date formatting
      const startDate = formatDateForAPI(selectedDate);
      const endDate = startDate; // Same date for start and end

      // Check if selected date is today to enable past slot filtering
      const today = new Date();
      const isSelectedDateToday = isSameDay(selectedDate, today);

      console.log('SchedulePage - Loading slots for:', selectedDate.toDateString(), `(day ${selectedDate.getDay()})`);
      console.log('SchedulePage - API date string:', startDate);

      loadAvailableSlots(selectedBusiness.id, selectedService.id, {
        startDate,
        endDate,
        filterPastSlots: isSelectedDateToday,
        userTimeZone
      });
    }
  }, [selectedBusiness?.id, selectedService?.id, selectedDate, loadAvailableSlots]);

  // Auto-refresh slots when today is selected to filter out past slots
  const refreshCurrentSlots = useCallback(async () => {
    if (selectedBusiness?.id && selectedService?.id && isDateInValidRange(selectedDate)) {
      setIsRefreshingSlots(true);
      
      try {
        // Use timezone-safe date formatting
        const startDate = formatDateForAPI(selectedDate);
        const endDate = startDate; // Same date for start and end

        const today = new Date();
        const isSelectedDateToday = isSameDay(selectedDate, today);

        await refreshSlots(selectedBusiness.id, selectedService.id, {
          startDate,
          endDate,
          filterPastSlots: isSelectedDateToday,
          userTimeZone
        });
      } finally {
        setIsRefreshingSlots(false);
      }
    }
  }, [selectedBusiness?.id, selectedService?.id, selectedDate, refreshSlots]);

  // Enable auto-refresh only when today is selected
  const today = new Date();
  const isTodaySelected = isSameDay(selectedDate, today);
  const shouldAutoRefresh = isTodaySelected && selectedService !== null;

  useAutoRefreshSlots({
    isEnabled: shouldAutoRefresh,
    onRefresh: refreshCurrentSlots,
    refreshInterval: 60000, // Refresh every minute
  });

  // Compute loading and error states
  const isLoading = servicesLoading || roleLoading;
  const error = servicesError || slotsError;

  const handleBackToServices = useCallback(() => {
    setSelectedService(null);
    updateURL(); // Clear service from URL
  }, [updateURL]);

  const handleServiceSelect = useCallback(async (service: Service) => {
    setSelectedService(service);
    updateURL(service.id); // Update URL with selected service
    
    // Always reset to default date when selecting a service (requirement 7.1, 7.2)
    // This ensures consistent behavior: today's date (or next business day) is always used
    try {
      const defaultDate = await getDefaultDate(selectedBusiness?.id);
      setSelectedDate(defaultDate);
      setHasUserChangedDate(false); // Reset user change flag since we're setting default
      
      console.log(`Service selected: ${service.name}, default date set to: ${defaultDate.toDateString()}`);
    } catch (error) {
      console.error('Failed to get default date, using today:', error);
      const today = new Date();
      setSelectedDate(today);
      setHasUserChangedDate(false);
    }
  }, [updateURL, getDefaultDate, selectedBusiness?.id]);

  const handleDateChange = useCallback((date: Date) => {
    console.log('Date changed to:', date.toDateString());
    setSelectedDate(date);
    setHasUserChangedDate(true); // Mark that user has manually changed the date
    
    // Clear any refresh state when user manually changes date
    setIsRefreshingSlots(false);
  }, []);

  // Callback for when a booking is successfully created
  const handleBookingCreated = useCallback(async (booking: unknown) => {
    // Refresh slots after a short delay to get server state with loading indicator
    setTimeout(async () => {
      if (selectedBusiness?.id && selectedService?.id && isDateInValidRange(selectedDate)) {
        setIsRefreshingSlots(true);
        
        try {
          // Use timezone-safe date formatting
          const startDate = formatDateForAPI(selectedDate);
          const endDate = startDate; // Same date for start and end

          // Check if selected date is today to enable past slot filtering
          const today = new Date();
          const isSelectedDateToday = isSameDay(selectedDate, today);

          await refreshSlots(selectedBusiness.id, selectedService.id, {
            startDate,
            endDate,
            filterPastSlots: isSelectedDateToday
          });
        } finally {
          setIsRefreshingSlots(false);
        }
      }
    }, 1000);
  }, [refreshSlots, selectedBusiness?.id, selectedService?.id, selectedDate]);

  // Check if user has appropriate role for schedule access
  const hasScheduleAccess = () => {
    if (!user) return false;
    return user.role === UserRole.STAFF ||
      user.role === UserRole.MANAGER ||
      user.role === UserRole.OWNER;
  };

  // Show business switching skeleton when switching businesses
  if (isSwitching) {
    return (
      <EmptyStateGuard>
        <BusinessSwitchingSkeleton />
      </EmptyStateGuard>
    );
  }

  // Show loading state while checking role permissions
  if (roleLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Verifying permissions...</p>
        </div>
      </div>
    );
  }

  // Show access denied for unauthorized users
  if (!isAuthorizedForCurrentRoute() || !hasScheduleAccess()) {
    return (
      <EmptyStateGuard>
        <div className="min-h-[60vh] flex items-center justify-center">
          <div className="text-center max-w-md mx-auto p-6">
            <div className="flex justify-center mb-4">
              <div className="rounded-full bg-red-100 p-3">
                <Shield className="h-8 w-8 text-red-600" />
              </div>
            </div>
            <h2 className="text-xl font-semibold mb-2">Access Denied</h2>
            <p className="text-muted-foreground mb-4">
              You don&apos;t have permission to access the schedule page. This feature is only available to staff members, managers, and business owners.
            </p>
            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <AlertTriangle className="h-4 w-4" />
              <span>
                Current role: {user?.role || 'Unknown'}
              </span>
            </div>
            <div className="mt-6">
              <Button
                variant="outline"
                onClick={() => window.history.back()}
                className="gap-2"
              >
                <ArrowLeft className="h-4 w-4" />
                Go Back
              </Button>
            </div>
          </div>
        </div>
      </EmptyStateGuard>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p>Loading schedule...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <EmptyStateGuard>
        <BusinessErrorDisplay
          title="Failed to load schedule"
          description="We couldn&apos;t load the schedule page. This might be a temporary issue."
          error={error}
          onRetry={() => {
            if (selectedBusiness?.id) {
              loadActiveServices(selectedBusiness.id, true);
            }
          }}
        />
      </EmptyStateGuard>
    );
  }

  return (
    <EmptyStateGuard requireServices={true}>
      <div className="space-y-6">
        {/* Header with breadcrumbs */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <span>Dashboard</span>
              <span>/</span>
              {selectedService ? (
                <>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleBackToServices();
                    }}
                    className="hover:text-foreground transition-colors"
                  >
                    Schedule
                  </button>
                  <span>/</span>
                  <span className="text-foreground">{selectedService.name}</span>
                </>
              ) : (
                <span className="text-foreground">Schedule</span>
              )}
            </div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Clock className="h-6 w-6" />
              {selectedService ? `${selectedService.name} - Schedule` : "Schedule"}
            </h1>
            {user && !selectedService && (
              <p className="text-muted-foreground">
                Select a service to view available booking slots
              </p>
            )}
            {selectedService && (
              <p className="text-muted-foreground">
                Viewing available slots for {selectedService.name}
              </p>
            )}
          </div>

          {selectedService && (
            <Button
              variant="outline"
              onClick={handleBackToServices}
              className="gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Services
            </Button>
          )}
        </div>

        {/* Main Content Area */}
        <div className="space-y-6">
          {/* Service Selection Panel */}
          {!selectedService && (
            <div className="border rounded-lg p-6">
              <div className="flex items-center gap-2 mb-4">
                <Calendar className="h-5 w-5" />
                <h2 className="text-lg font-semibold">Select a Service</h2>
              </div>
              <p className="text-muted-foreground mb-6">
                Choose a service to view its available booking slots and help customers make appointments.
              </p>

              <ServiceList
                services={activeServices}
                onServiceSelect={handleServiceSelect}
                isLoading={isLoading}
              />
            </div>
          )}

          {/* Service and Time Slot Panels - Vertical Layout */}
          {selectedService && (
            <>
              {/* Service Info Panel */}
              <div className="border rounded-lg p-6">
                <h3 className="font-semibold mb-4">Service Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Service</p>
                    <p className="font-medium">{selectedService.name}</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Duration</p>
                    <p className="font-medium">
                      {selectedService.durationMin < 60
                        ? `${selectedService.durationMin} min`
                        : `${Math.floor(selectedService.durationMin / 60)}h ${selectedService.durationMin % 60 > 0 ? `${selectedService.durationMin % 60}min` : ''}`
                      }
                    </p>
                  </div>
                  {selectedService.price !== null && (
                    <div>
                      <p className="text-sm text-muted-foreground">Price</p>
                      <p className="font-medium">
                        {formatPrice(selectedService.price)}
                      </p>
                    </div>
                  )}
                  {selectedBusiness?.maxConcurrentBookings && (
                    <div>
                      <div className="flex items-center gap-1.5 text-sm text-muted-foreground mb-1">
                        <Users className="h-3.5 w-3.5" />
                        <span>Max Capacity</span>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Info className="h-3.5 w-3.5 cursor-help" />
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="max-w-xs">
                                You can accept up to {selectedBusiness.maxConcurrentBookings} {selectedBusiness.maxConcurrentBookings === 1 ? 'customer' : 'customers'} at the same time across all services
                              </p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>
                      <p className="font-medium">
                        {selectedBusiness.maxConcurrentBookings} {selectedBusiness.maxConcurrentBookings === 1 ? 'customer' : 'customers'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Time Slots Panel */}
              <div className="border rounded-lg p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Clock className="h-5 w-5" />
                  <h2 className="text-lg font-semibold">Available Time Slots</h2>
                </div>

                <TimeSlotGrid
                  service={selectedService}
                  selectedDate={selectedDate}
                  availableSlots={availableSlots}
                  unavailableSlots={unavailableSlots}
                  hourlyGroups={hourlyGroups}
                  onDateChange={handleDateChange}
                  onBookingCreated={handleBookingCreated}
                  isLoading={slotsLoading}
                  error={slotsError}
                  isRefreshing={isRefreshingSlots}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </EmptyStateGuard>
  );
}