import { useState, useCallback, useRef } from 'react';
import { getAvailableSlots, TimeSlot, SlotQuery, HourlySlotGroup } from '@/lib/api';

interface UseAvailableSlotsState {
  slots: TimeSlot[];
  unavailableSlots: TimeSlot[];
  hourlyGroups: HourlySlotGroup[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  lastQuery: SlotQuery | null;
}

export function useAvailableSlots() {
  const [state, setState] = useState<UseAvailableSlotsState>({
    slots: [],
    unavailableSlots: [],
    hourlyGroups: [],
    loading: false,
    loaded: false,
    error: null,
    lastQuery: null,
  });

  // Keep track of active requests to prevent duplicate calls
  const activeRequests = useRef<Set<string>>(new Set());

  const loadAvailableSlots = useCallback(async (
    businessId: string,
    serviceId: string,
    query: SlotQuery,
    force = false
  ) => {
    const requestKey = `slots-${businessId}-${serviceId}-${query.startDate}-${query.endDate || ''}-${query.filterPastSlots || false}-${query.userTimeZone || ''}`;

    // Skip if request is already in progress
    if (activeRequests.current.has(requestKey)) return;

    try {
      activeRequests.current.add(requestKey);
      setState(prev => {
        // Skip if already loaded with same query and not forcing refresh
        if (prev.loaded && !force && 
            prev.lastQuery?.startDate === query.startDate && 
            prev.lastQuery?.endDate === query.endDate &&
            prev.lastQuery?.filterPastSlots === query.filterPastSlots &&
            prev.lastQuery?.userTimeZone === query.userTimeZone) {
          return prev;
        }

        return {
          ...prev,
          loading: true,
          error: null,
          lastQuery: query
        };
      });

      const slotResponse = await getAvailableSlots(businessId, serviceId, query);

      // Validate SlotResponse structure to handle malformed data (requirement 10.4)
      if (!slotResponse || typeof slotResponse !== 'object') {
        throw new Error('Invalid slot response: Response is not an object');
      }

      // Ensure required properties exist with proper types
      if (!Array.isArray(slotResponse.availableSlots)) {
        throw new Error('Invalid slot response: availableSlots must be an array');
      }

      if (!Array.isArray(slotResponse.unavailableSlots)) {
        throw new Error('Invalid slot response: unavailableSlots must be an array');
      }

      if (!Array.isArray(slotResponse.hourlyGroups)) {
        throw new Error('Invalid slot response: hourlyGroups must be an array');
      }

      console.log('useAvailableSlots - Raw API response:', {
        businessId,
        serviceId,
        query,
        availableCount: slotResponse.availableSlots.length,
        unavailableCount: slotResponse.unavailableSlots.length,
        hourlyGroupsCount: slotResponse.hourlyGroups.length
      });

      // Transform the slots to ensure dates are properly parsed with validation
      const transformSlots = (slots: TimeSlot[]): TimeSlot[] => {
        return slots.map((slot, index) => {
          // Validate slot structure
          if (!slot || typeof slot !== 'object') {
            throw new Error(`Invalid slot at index ${index}: Slot must be an object`);
          }

          // Validate required slot properties
          if (!slot.startTime || !slot.endTime) {
            throw new Error(`Invalid slot at index ${index}: Missing startTime or endTime`);
          }

          if (typeof slot.availableCapacity !== 'number' || typeof slot.totalCapacity !== 'number') {
            throw new Error(`Invalid slot at index ${index}: Capacity values must be numbers`);
          }

          if (typeof slot.isAvailable !== 'boolean' || typeof slot.isFullyBooked !== 'boolean') {
            throw new Error(`Invalid slot at index ${index}: Boolean flags must be boolean values`);
          }

          if (!['available', 'fully-booked', 'past'].includes(slot.displayStatus)) {
            throw new Error(`Invalid slot at index ${index}: Invalid displayStatus value`);
          }

          // Parse dates with validation
          const startTime = new Date(slot.startTime);
          const endTime = new Date(slot.endTime);

          if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
            throw new Error(`Invalid slot at index ${index}: Invalid date format`);
          }

          return {
            ...slot,
            startTime,
            endTime,
          };
        });
      };

      const transformedAvailableSlots = transformSlots(slotResponse.availableSlots);
      const transformedUnavailableSlots = transformSlots(slotResponse.unavailableSlots);

      // Transform hourly groups with validation
      const transformedHourlyGroups: HourlySlotGroup[] = slotResponse.hourlyGroups.map((group, index) => {
        // Validate hourly group structure
        if (!group || typeof group !== 'object') {
          throw new Error(`Invalid hourly group at index ${index}: Group must be an object`);
        }

        if (typeof group.hour !== 'string' || typeof group.hourValue !== 'number') {
          throw new Error(`Invalid hourly group at index ${index}: Invalid hour or hourValue`);
        }

        if (!Array.isArray(group.availableSlots) || !Array.isArray(group.unavailableSlots)) {
          throw new Error(`Invalid hourly group at index ${index}: Slot arrays must be arrays`);
        }

        return {
          ...group,
          availableSlots: transformSlots(group.availableSlots),
          unavailableSlots: transformSlots(group.unavailableSlots),
        };
      });

      console.log('useAvailableSlots - Transformed response:', {
        availableSlots: transformedAvailableSlots.length,
        unavailableSlots: transformedUnavailableSlots.length,
        hourlyGroups: transformedHourlyGroups.length
      });

      // Sort slots by start time (backend filtering handles past slots now)
      const sortedAvailableSlots = transformedAvailableSlots.sort(
        (a, b) => a.startTime.getTime() - b.startTime.getTime()
      );
      const sortedUnavailableSlots = transformedUnavailableSlots.sort(
        (a, b) => a.startTime.getTime() - b.startTime.getTime()
      );

      setState(prev => ({
        ...prev,
        slots: sortedAvailableSlots,
        unavailableSlots: sortedUnavailableSlots,
        hourlyGroups: transformedHourlyGroups,
        loading: false,
        loaded: true,
        error: null
      }));
    } catch (err) {
      console.error("Error fetching available slots:", err);
      
      // Provide more specific error messages based on error type
      let errorMessage = "Failed to load available slots";
      
      if (err instanceof Error) {
        if (err.message.includes('Invalid slot response')) {
          errorMessage = `Data format error: ${err.message}`;
        } else if (err.message.includes('fetch')) {
          errorMessage = "Network error: Unable to connect to server. Please check your connection and try again.";
        } else if (err.message.includes('404')) {
          errorMessage = "Service not found. Please verify the service exists and try again.";
        } else if (err.message.includes('403') || err.message.includes('401')) {
          errorMessage = "Access denied. Please check your permissions and try again.";
        } else if (err.message.includes('500')) {
          errorMessage = "Server error. Please try again later or contact support.";
        } else {
          errorMessage = err.message;
        }
      }
      
      setState(prev => ({
        ...prev,
        loading: false,
        error: errorMessage
      }));
    } finally {
      activeRequests.current.delete(requestKey);
    }
  }, []);

  const clearSlots = useCallback(() => {
    setState(prev => ({
      ...prev,
      slots: [],
      unavailableSlots: [],
      hourlyGroups: [],
      loaded: false,
      lastQuery: null
    }));
  }, []);

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  const refresh = useCallback((
    businessId: string,
    serviceId: string,
    query: SlotQuery
  ) => {
    return loadAvailableSlots(businessId, serviceId, query, true);
  }, [loadAvailableSlots]);

  // Helper function to validate if a slot can be selected (requirement 9.4, 10.5)
  const isSlotSelectable = useCallback((slot: TimeSlot): boolean => {
    // Only allow selection of available slots with proper status
    return slot.isAvailable && 
           slot.displayStatus === 'available' && 
           slot.availableCapacity > 0 && 
           !slot.isFullyBooked;
  }, []);

  // Helper function to get only selectable slots from current state
  const getSelectableSlots = useCallback((): TimeSlot[] => {
    return state.slots.filter(isSlotSelectable);
  }, [state.slots, isSlotSelectable]);

  // Helper function to update slots after booking creation
  const updateSlotCapacity = useCallback((slotStartTime: Date, capacityChange: number) => {
    setState(prev => ({
      ...prev,
      slots: prev.slots.map(slot => {
        if (slot.startTime.getTime() === slotStartTime.getTime()) {
          const newAvailableCapacity = slot.availableCapacity + capacityChange;
          const isAvailable = newAvailableCapacity > 0;
          return {
            ...slot,
            availableCapacity: Math.max(0, newAvailableCapacity),
            isAvailable,
            isFullyBooked: !isAvailable,
            displayStatus: isAvailable ? 'available' as const : 'fully-booked' as const
          };
        }
        return slot;
      }),
      // Also update hourly groups
      hourlyGroups: prev.hourlyGroups.map(group => ({
        ...group,
        availableSlots: group.availableSlots.map(slot => {
          if (slot.startTime.getTime() === slotStartTime.getTime()) {
            const newAvailableCapacity = slot.availableCapacity + capacityChange;
            const isAvailable = newAvailableCapacity > 0;
            return {
              ...slot,
              availableCapacity: Math.max(0, newAvailableCapacity),
              isAvailable,
              isFullyBooked: !isAvailable,
              displayStatus: isAvailable ? 'available' as const : 'fully-booked' as const
            };
          }
          return slot;
        }),
        unavailableSlots: group.unavailableSlots.map(slot => {
          if (slot.startTime.getTime() === slotStartTime.getTime()) {
            const newAvailableCapacity = slot.availableCapacity + capacityChange;
            const isAvailable = newAvailableCapacity > 0;
            // If slot becomes available, it should move to availableSlots array
            // This is a simplified update - in practice, the parent component should refresh
            return {
              ...slot,
              availableCapacity: Math.max(0, newAvailableCapacity),
              isAvailable,
              isFullyBooked: !isAvailable,
              displayStatus: isAvailable ? 'available' as const : 'fully-booked' as const
            };
          }
          return slot;
        })
      }))
    }));
  }, []);

  return {
    ...state,
    loadAvailableSlots,
    clearSlots,
    clearError,
    refresh,
    updateSlotCapacity,
    isSlotSelectable,
    getSelectableSlots,
  };
}