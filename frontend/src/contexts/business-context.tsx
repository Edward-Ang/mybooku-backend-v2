'use client';

import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import { Business, getBusinesses, Service, getServices, ApiError, NetworkError, AvailabilityValidationError } from '@/lib/api';
import { toast } from 'sonner';

// Types
interface BusinessContextState {
  selectedBusiness: Business | null;
  businesses: Business[];
  services: Service[];
  isLoading: boolean;
  isSwitching: boolean;
  isLoadingServices: boolean;
  error: string | null;
  initialized: boolean;
  // Optimistic update state
  optimisticUpdates: {
    businesses: Record<string, Partial<Business>>;
    services: Record<string, Partial<Service>>;
  };
}

interface BusinessContextType extends BusinessContextState {
  selectBusiness: (businessId: string) => Promise<void>;
  selectBusinessAfterRefresh: (businessId: string) => Promise<void>;
  refreshBusinesses: () => Promise<Business[]>;
  refreshServices: () => Promise<void>;
  clearError: () => void;
  retryLastOperation: () => Promise<void>;
  hasBusinesses: boolean;
  hasServices: boolean;
  // Optimistic update methods
  applyOptimisticBusinessUpdate: (businessId: string, update: Partial<Business>) => void;
  revertOptimisticBusinessUpdate: (businessId: string) => void;
  getBusinessWithOptimisticUpdates: (businessId: string) => Business | null;
}

// Local storage key
const BUSINESS_STORAGE_KEY = 'selectedBusinessId';

// Action types
type BusinessAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_SWITCHING'; payload: boolean }
  | { type: 'SET_LOADING_SERVICES'; payload: boolean }
  | { type: 'SET_ERROR'; payload: string | null }
  | { type: 'SET_BUSINESSES'; payload: Business[] }
  | { type: 'SET_SERVICES'; payload: Service[] }
  | { type: 'SET_SELECTED_BUSINESS'; payload: Business | null }
  | { type: 'SET_INITIALIZED'; payload: boolean }
  | { type: 'CLEAR_ERROR' }
  | { type: 'APPLY_OPTIMISTIC_BUSINESS_UPDATE'; payload: { businessId: string; update: Partial<Business> } }
  | { type: 'REVERT_OPTIMISTIC_BUSINESS_UPDATE'; payload: string }
  | { type: 'CLEAR_OPTIMISTIC_UPDATES' };

// Initial state
const initialState: BusinessContextState = {
  selectedBusiness: null,
  businesses: [],
  services: [],
  isLoading: false,
  isSwitching: false,
  isLoadingServices: false,
  error: null,
  initialized: false,
  optimisticUpdates: {
    businesses: {},
    services: {}
  },
};

// Track last operation for retry functionality
interface LastOperation {
  type: 'loadBusinesses' | 'selectBusiness' | 'refreshBusinesses' | 'loadServices' | 'refreshServices';
  params?: Record<string, unknown>;
}

// Reducer
function businessReducer(state: BusinessContextState, action: BusinessAction): BusinessContextState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_SWITCHING':
      return { ...state, isSwitching: action.payload };
    case 'SET_LOADING_SERVICES':
      return { ...state, isLoadingServices: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload, isLoading: false, isSwitching: false, isLoadingServices: false };
    case 'SET_BUSINESSES':
      return { 
        ...state, 
        businesses: action.payload,
        // Clear optimistic updates when fresh data arrives
        optimisticUpdates: { ...state.optimisticUpdates, businesses: {} }
      };
    case 'SET_SERVICES':
      return { 
        ...state, 
        services: action.payload,
        // Clear optimistic updates when fresh data arrives
        optimisticUpdates: { ...state.optimisticUpdates, services: {} }
      };
    case 'SET_SELECTED_BUSINESS':
      return { ...state, selectedBusiness: action.payload, isSwitching: false };
    case 'SET_INITIALIZED':
      return { ...state, initialized: action.payload };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    case 'APPLY_OPTIMISTIC_BUSINESS_UPDATE':
      return {
        ...state,
        optimisticUpdates: {
          ...state.optimisticUpdates,
          businesses: {
            ...state.optimisticUpdates.businesses,
            [action.payload.businessId]: action.payload.update
          }
        }
      };
    case 'REVERT_OPTIMISTIC_BUSINESS_UPDATE':
      const { [action.payload]: removed, ...remainingBusinessUpdates } = state.optimisticUpdates.businesses;
      return {
        ...state,
        optimisticUpdates: {
          ...state.optimisticUpdates,
          businesses: remainingBusinessUpdates
        }
      };
    case 'CLEAR_OPTIMISTIC_UPDATES':
      return {
        ...state,
        optimisticUpdates: {
          businesses: {},
          services: {}
        }
      };
    default:
      return state;
  }
}

// Context
const BusinessContext = createContext<BusinessContextType | undefined>(undefined);

// Local storage utilities with error handling
const getStoredBusinessId = (): string | null => {
  try {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(BUSINESS_STORAGE_KEY);
  } catch (error) {
    console.warn('Failed to read from localStorage:', error);
    return null;
  }
};

const setStoredBusinessId = (businessId: string | null): void => {
  try {
    if (typeof window === 'undefined') return;
    if (businessId) {
      localStorage.setItem(BUSINESS_STORAGE_KEY, businessId);
    } else {
      localStorage.removeItem(BUSINESS_STORAGE_KEY);
    }
  } catch (error) {
    console.warn('Failed to write to localStorage:', error);
  }
};

// Provider component
interface BusinessContextProviderProps {
  children: React.ReactNode;
}

export function BusinessContextProvider({ children }: BusinessContextProviderProps) {
  const [state, dispatch] = useReducer(businessReducer, initialState);
  const [lastOperation, setLastOperation] = React.useState<LastOperation | null>(null);

  // Enhanced error message formatting
  const formatErrorMessage = useCallback((error: unknown, context: string): string => {
    if (error instanceof AvailabilityValidationError) {
      return `Availability validation failed: ${error.message}`;
    } else if (error instanceof NetworkError) {
      return `Network error: ${error.message}`;
    } else if (error instanceof ApiError) {
      return `Server error (${error.status}): ${error.message}`;
    } else if (error instanceof Error) {
      return error.message;
    }
    return `Failed to ${context}`;
  }, []);

  // Load businesses from API
  const loadBusinesses = useCallback(async (showToast = false) => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });
      setLastOperation({ type: 'loadBusinesses' });

      const businesses = await getBusinesses();
      dispatch({ type: 'SET_BUSINESSES', payload: businesses });

      if (showToast) {
        toast.success('Businesses loaded successfully');
      }

      return businesses;
    } catch (error) {
      const errorMessage = formatErrorMessage(error, 'load businesses');
      dispatch({ type: 'SET_ERROR', payload: errorMessage });

      if (showToast) {
        toast.error(`Failed to load businesses: ${errorMessage}`);
      }

      throw error;
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [formatErrorMessage]);

  // Load services for the selected business
  const loadServices = useCallback(async (businessId: string, showToast = false) => {
    try {
      dispatch({ type: 'SET_LOADING_SERVICES', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });
      setLastOperation({ type: 'loadServices', params: { businessId } });

      const services = await getServices(businessId);
      dispatch({ type: 'SET_SERVICES', payload: services });

      if (showToast) {
        toast.success('Services loaded successfully');
      }

      return services;
    } catch (error) {
      const errorMessage = formatErrorMessage(error, 'load services');
      dispatch({ type: 'SET_ERROR', payload: errorMessage });

      if (showToast) {
        toast.error(`Failed to load services: ${errorMessage}`);
      }

      throw error;
    } finally {
      dispatch({ type: 'SET_LOADING_SERVICES', payload: false });
    }
  }, [formatErrorMessage]);

  // Select a business and persist to localStorage
  const selectBusiness = useCallback(async (businessId: string) => {
    const previousBusiness = state.selectedBusiness;

    try {
      dispatch({ type: 'SET_SWITCHING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });
      setLastOperation({ type: 'selectBusiness', params: { businessId } });

      const business = state.businesses.find(b => b.id === businessId);
      if (!business) {
        throw new Error('Business not found');
      }

      // Add a small delay to show loading state for better UX
      await new Promise(resolve => setTimeout(resolve, 300));

      dispatch({ type: 'SET_SELECTED_BUSINESS', payload: business });
      setStoredBusinessId(businessId);

      // Load services for the selected business
      loadServices(businessId, false);

      toast.success(`Switched to ${business.name}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to select business';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });

      // Revert to previous business on error
      if (previousBusiness) {
        dispatch({ type: 'SET_SELECTED_BUSINESS', payload: previousBusiness });
        setStoredBusinessId(previousBusiness.id);
      }

      toast.error(`Failed to switch business: ${errorMessage}`);
      throw error;
    }
  }, [state.businesses, state.selectedBusiness, loadServices]);

  // Select a business after refreshing the businesses list (useful for newly created businesses)
  const selectBusinessAfterRefresh = useCallback(async (businessId: string) => {
    try {
      dispatch({ type: 'SET_SWITCHING', payload: true });
      dispatch({ type: 'SET_ERROR', payload: null });

      // First refresh the businesses list
      const businesses = await loadBusinesses(false); // Don't show toast for this internal refresh

      // Find the business in the refreshed list
      const business = businesses.find(b => b.id === businessId);
      if (!business) {
        throw new Error('Business not found after refresh');
      }

      // Add a small delay to show loading state for better UX
      await new Promise(resolve => setTimeout(resolve, 300));

      dispatch({ type: 'SET_SELECTED_BUSINESS', payload: business });
      setStoredBusinessId(businessId);

      // Load services for the selected business
      loadServices(businessId, false);

      toast.success(`Switched to ${business.name}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to select business';
      dispatch({ type: 'SET_ERROR', payload: errorMessage });
      toast.error(`Failed to switch business: ${errorMessage}`);
      throw error;
    }
  }, [loadBusinesses, loadServices]);

  // Refresh businesses list
  const refreshBusinesses = useCallback(async () => {
    try {
      setLastOperation({ type: 'refreshBusinesses' });
      const businesses = await loadBusinesses(true);

      // If we have a selected business, make sure it still exists
      if (state.selectedBusiness) {
        const stillExists = businesses.find(b => b.id === state.selectedBusiness!.id);
        if (!stillExists) {
          dispatch({ type: 'SET_SELECTED_BUSINESS', payload: null });
          setStoredBusinessId(null);
          toast.warning('Your selected business is no longer available');
        }
      }

      return businesses;
    } catch (error) {
      // Error is already handled in loadBusinesses
      console.error('Failed to refresh businesses:', error);
      throw error;
    }
  }, [loadBusinesses, state.selectedBusiness]);

  // Refresh services for the selected business
  const refreshServices = useCallback(async () => {
    if (!state.selectedBusiness?.id) {
      throw new Error('No business selected');
    }

    try {
      setLastOperation({ type: 'refreshServices' });
      await loadServices(state.selectedBusiness.id, true);
    } catch (error) {
      console.error('Failed to refresh services:', error);
      throw error;
    }
  }, [loadServices, state.selectedBusiness]);

  // Clear error state
  const clearError = useCallback(() => {
    dispatch({ type: 'CLEAR_ERROR' });
  }, []);

  // Optimistic update methods
  const applyOptimisticBusinessUpdate = useCallback((businessId: string, update: Partial<Business>) => {
    dispatch({ 
      type: 'APPLY_OPTIMISTIC_BUSINESS_UPDATE', 
      payload: { businessId, update } 
    });
  }, []);

  const revertOptimisticBusinessUpdate = useCallback((businessId: string) => {
    dispatch({ 
      type: 'REVERT_OPTIMISTIC_BUSINESS_UPDATE', 
      payload: businessId 
    });
  }, []);

  const getBusinessWithOptimisticUpdates = useCallback((businessId: string): Business | null => {
    const business = state.businesses.find(b => b.id === businessId);
    if (!business) return null;

    const optimisticUpdate = state.optimisticUpdates.businesses[businessId];
    if (!optimisticUpdate) return business;

    return { ...business, ...optimisticUpdate };
  }, [state.businesses, state.optimisticUpdates.businesses]);

  // Retry last failed operation
  const retryLastOperation = useCallback(async () => {
    if (!lastOperation) return;

    try {
      switch (lastOperation.type) {
        case 'loadBusinesses':
          await loadBusinesses(true);
          break;
        case 'selectBusiness':
          if (lastOperation.params && 'businessId' in lastOperation.params) {
            await selectBusiness(lastOperation.params.businessId as string);
          }
          break;
        case 'refreshBusinesses':
          await refreshBusinesses();
          break;
        case 'loadServices':
          if (lastOperation.params && 'businessId' in lastOperation.params) {
            await loadServices(lastOperation.params.businessId as string, true);
          }
          break;
        case 'refreshServices':
          await refreshServices();
          break;
      }
    } catch (error) {
      console.error('Retry failed:', error);
    }
  }, [lastOperation, loadBusinesses, selectBusiness, refreshBusinesses, loadServices, refreshServices]);

  // Initialize context on mount
  useEffect(() => {
    const initializeContext = async () => {
      try {
        // Load businesses (backend now handles sub-accounts properly)
        const businesses = await loadBusinesses();

        // Try to restore selected business from localStorage
        const storedBusinessId = getStoredBusinessId();
        let selectedBusinessId: string | null = null;

        if (storedBusinessId && businesses.length > 0) {
          const storedBusiness = businesses.find(b => b.id === storedBusinessId);
          if (storedBusiness) {
            dispatch({ type: 'SET_SELECTED_BUSINESS', payload: storedBusiness });
            selectedBusinessId = storedBusiness.id;
          } else {
            // Stored business no longer exists, clear storage
            setStoredBusinessId(null);
          }
        }

        // If no stored business but businesses exist, select the first one
        if (!storedBusinessId && businesses.length > 0) {
          const firstBusiness = businesses[0];
          dispatch({ type: 'SET_SELECTED_BUSINESS', payload: firstBusiness });
          setStoredBusinessId(firstBusiness.id);
          selectedBusinessId = firstBusiness.id;
        }

        // Load services for the selected business
        if (selectedBusinessId) {
          loadServices(selectedBusinessId, false);
        }
      } catch (error) {
        console.error('Failed to initialize business context:', error);
      } finally {
        dispatch({ type: 'SET_INITIALIZED', payload: true });
      }
    };

    initializeContext();
  }, [loadBusinesses]);

  // Context value
  const contextValue: BusinessContextType = {
    ...state,
    selectBusiness,
    selectBusinessAfterRefresh,
    refreshBusinesses,
    refreshServices,
    clearError,
    retryLastOperation,
    hasBusinesses: state.businesses.length > 0,
    hasServices: state.services.length > 0,
    applyOptimisticBusinessUpdate,
    revertOptimisticBusinessUpdate,
    getBusinessWithOptimisticUpdates,
  };

  return (
    <BusinessContext.Provider value={contextValue}>
      {children}
    </BusinessContext.Provider>
  );
}

// Custom hook to use business context
export function useBusinessContext(): BusinessContextType {
  const context = useContext(BusinessContext);

  if (context === undefined) {
    throw new Error('useBusinessContext must be used within a BusinessContextProvider');
  }

  return context;
}