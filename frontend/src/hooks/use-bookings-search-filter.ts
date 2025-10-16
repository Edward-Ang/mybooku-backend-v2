import { useState, useCallback } from 'react';
import { BookingDisplay } from '@/hooks/use-lazy-bookings';
import { 
  filterBookings, 
  SearchAndFilterState, 
  TabFilterState, 
  defaultSearchAndFilterState,
  StatusFilterValue 
} from '@/lib/search-utils';

export function useBookingsSearchFilter() {
  const [filterState, setFilterState] = useState<SearchAndFilterState>(defaultSearchAndFilterState);

  // Update search term for a specific tab
  const updateSearchTerm = useCallback((tab: 'today' | 'future' | 'past', searchTerm: string) => {
    setFilterState(prev => ({
      ...prev,
      [tab]: {
        ...prev[tab],
        searchTerm
      }
    }));
  }, []);

  // Update status filter for a specific tab
  const updateStatusFilter = useCallback((tab: 'today' | 'future' | 'past', statusFilter: StatusFilterValue) => {
    setFilterState(prev => ({
      ...prev,
      [tab]: {
        ...prev[tab],
        statusFilter
      }
    }));
  }, []);

  // Clear all filters for a specific tab
  const clearFilters = useCallback((tab: 'today' | 'future' | 'past') => {
    setFilterState(prev => ({
      ...prev,
      [tab]: {
        searchTerm: '',
        statusFilter: 'all'
      }
    }));
  }, []);

  // Get filter state for a specific tab
  const getTabFilterState = useCallback((tab: 'today' | 'future' | 'past'): TabFilterState => {
    return filterState[tab];
  }, [filterState]);

  // Check if any filters are active for a tab
  const hasActiveFilters = useCallback((tab: 'today' | 'future' | 'past'): boolean => {
    const tabState = filterState[tab];
    return tabState.searchTerm.trim() !== '' || tabState.statusFilter !== 'all';
  }, [filterState]);

  // Filter bookings for a specific tab
  const getFilteredBookings = useCallback((
    tab: 'today' | 'future' | 'past',
    bookings: BookingDisplay[]
  ): BookingDisplay[] => {
    const tabState = filterState[tab];
    return filterBookings(bookings, tabState.searchTerm, tabState.statusFilter);
  }, [filterState]);

  // Get results count for a tab
  const getResultsCount = useCallback((
    tab: 'today' | 'future' | 'past',
    bookings: BookingDisplay[]
  ): { total: number; filtered: number } => {
    const filtered = getFilteredBookings(tab, bookings);
    return {
      total: bookings.length,
      filtered: filtered.length
    };
  }, [getFilteredBookings]);

  return {
    filterState,
    updateSearchTerm,
    updateStatusFilter,
    clearFilters,
    getTabFilterState,
    hasActiveFilters,
    getFilteredBookings,
    getResultsCount
  };
}