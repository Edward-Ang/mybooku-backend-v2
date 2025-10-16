import { useState, useCallback, useRef } from 'react';
import { getActiveServices, Service } from '@/lib/api';

interface UseActiveServicesState {
  services: Service[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
}

export function useActiveServices() {
  const [state, setState] = useState<UseActiveServicesState>({
    services: [],
    loading: false,
    loaded: false,
    error: null,
  });

  // Keep track of active requests to prevent duplicate calls
  const activeRequests = useRef<Set<string>>(new Set());

  const loadActiveServices = useCallback(async (businessId: string, force = false) => {
    const requestKey = `active-services-${businessId}`;

    // Skip if request is already in progress
    if (activeRequests.current.has(requestKey)) return;

    try {
      activeRequests.current.add(requestKey);
      setState(prev => {
        // Skip if already loaded and not forcing refresh
        if (prev.loaded && !force) return prev;

        return {
          ...prev,
          loading: true,
          error: null
        };
      });

      const services = await getActiveServices(businessId);

      setState(prev => ({
        ...prev,
        services,
        loading: false,
        loaded: true,
        error: null
      }));
    } catch (err) {
      console.error("Error fetching active services:", err);
      setState(prev => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "Failed to load active services"
      }));
    } finally {
      activeRequests.current.delete(requestKey);
    }
  }, []);

  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  const refresh = useCallback((businessId: string) => {
    return loadActiveServices(businessId, true);
  }, [loadActiveServices]);

  return {
    ...state,
    loadActiveServices,
    clearError,
    refresh,
  };
}