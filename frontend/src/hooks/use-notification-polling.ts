/**
 * React hook for smart notification count polling
 * Integrates NotificationPollingManager with React component lifecycle
 */

import { useEffect, useRef, useCallback, useState } from 'react';
import { 
  NotificationPollingManager, 
  CountUpdateCallback, 
  ErrorCallback, 
  NetworkStatusCallback 
} from '@/lib/notification-polling-manager';

interface UseNotificationPollingOptions {
  businessId: string;
  onCountUpdate?: CountUpdateCallback;
  onError?: ErrorCallback;
  onNetworkStatusChange?: NetworkStatusCallback;
  autoStart?: boolean; // Whether to start polling automatically (default: true)
}

interface UseNotificationPollingReturn {
  // Status
  isPolling: boolean;
  isOnline: boolean;
  isPaused: boolean;
  lastFetch: Date | null;
  
  // Controls
  startPolling: () => void;
  stopPolling: () => void;
  pausePolling: () => void;
  resumePolling: () => void;
  invalidateCount: () => void;
  setDialogOpen: (isOpen: boolean) => void;
  
  // Status info
  getStatus: () => ReturnType<NotificationPollingManager['getStatus']>;
}

export function useNotificationPolling({
  businessId,
  onCountUpdate,
  onError,
  onNetworkStatusChange,
  autoStart = true,
}: UseNotificationPollingOptions): UseNotificationPollingReturn {
  const pollingManagerRef = useRef<NotificationPollingManager | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  
  // State for tracking polling status
  const [isPolling, setIsPolling] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isPaused, setIsPaused] = useState(false);
  const [lastFetch, setLastFetch] = useState<Date | null>(null);

  // Initialize polling manager
  useEffect(() => {
    pollingManagerRef.current = new NotificationPollingManager();
    
    return () => {
      if (pollingManagerRef.current) {
        pollingManagerRef.current.destroy();
        pollingManagerRef.current = null;
      }
    };
  }, []);

  // Enhanced callbacks that update local state
  const enhancedCountUpdateCallback = useCallback<CountUpdateCallback>((businessId, count) => {
    setLastFetch(new Date());
    if (onCountUpdate) {
      onCountUpdate(businessId, count);
    }
  }, [onCountUpdate]);

  const enhancedErrorCallback = useCallback<ErrorCallback>((businessId, error) => {
    console.error(`Polling error for business ${businessId}:`, error);
    if (onError) {
      onError(businessId, error);
    }
  }, [onError]);

  const enhancedNetworkCallback = useCallback<NetworkStatusCallback>((online) => {
    setIsOnline(online);
    if (onNetworkStatusChange) {
      onNetworkStatusChange(online);
    }
  }, [onNetworkStatusChange]);

  // Start polling
const startPolling = useCallback(() => {
  if (!pollingManagerRef.current || !businessId) return;

  // prevent duplicate intervals
  if (cleanupRef.current) {
    return; 
  }

  cleanupRef.current = pollingManagerRef.current.startCountPolling(
    businessId,
    enhancedCountUpdateCallback,
    enhancedErrorCallback,
    enhancedNetworkCallback
  );

  setIsPolling(true);
  setIsPaused(false);
}, [businessId, enhancedCountUpdateCallback, enhancedErrorCallback, enhancedNetworkCallback]);


  // Stop polling
  const stopPolling = useCallback(() => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
    
    if (pollingManagerRef.current) {
      setIsPolling(false);
      setIsPaused(false);
      setLastFetch(null);
    }
  }, []);

  // Pause polling
  const pausePolling = useCallback(() => {
    if (pollingManagerRef.current) {
      pollingManagerRef.current.pausePolling();
      setIsPaused(true);
    }
  }, []);

  // Resume polling
  const resumePolling = useCallback(() => {
    if (pollingManagerRef.current) {
      pollingManagerRef.current.resumePolling();
      setIsPaused(false);
    }
  }, []);

  // Invalidate count and fetch immediately
  const invalidateCount = useCallback(() => {
    if (pollingManagerRef.current) {
      pollingManagerRef.current.invalidateCount();
    }
  }, []);

  // Set dialog open state
  const setDialogOpen = useCallback((isOpen: boolean) => {
    if (pollingManagerRef.current) {
      pollingManagerRef.current.setDialogOpen(isOpen);
      setIsPaused(isOpen);
    }
  }, []);

  // Get current status
  const getStatus = useCallback(() => {
    return pollingManagerRef.current?.getStatus() || {
      isPolling: false,
      currentBusinessId: null,
      isDialogOpen: false,
      isOnline: false,
      isPaused: false,
      lastCountFetch: null,
      retryAttempts: 0,
    };
  }, []);

  // Auto-start polling when businessId changes
  useEffect(() => {
    if (autoStart && businessId) {
      startPolling();
    }
    
    return () => {
      if (cleanupRef.current) {
        cleanupRef.current();
        cleanupRef.current = null;
      }
    };
  }, [businessId, autoStart, startPolling]);

  return {
    // Status
    isPolling,
    isOnline,
    isPaused,
    lastFetch,
    
    // Controls
    startPolling,
    stopPolling,
    pausePolling,
    resumePolling,
    invalidateCount,
    setDialogOpen,
    
    // Status info
    getStatus,
  };
}

/**
 * Hook for managing polling across multiple businesses
 */
interface UseMultiBusinessPollingOptions {
  businessIds: string[];
  onCountUpdate?: (businessId: string, count: number) => void;
  onError?: (businessId: string, error: Error) => void;
  onNetworkStatusChange?: (isOnline: boolean) => void;
}

export function useMultiBusinessPolling({
  businessIds,
  onCountUpdate,
  onError,
  onNetworkStatusChange,
}: UseMultiBusinessPollingOptions) {
  const pollingManagers = useRef<Map<string, NotificationPollingManager>>(new Map());
  const cleanupFunctions = useRef<Map<string, () => void>>(new Map());
  
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pollingStatus, setPollingStatus] = useState<Map<string, boolean>>(new Map());

  // Enhanced network callback
  const enhancedNetworkCallback = useCallback<NetworkStatusCallback>((online) => {
    setIsOnline(online);
    if (onNetworkStatusChange) {
      onNetworkStatusChange(online);
    }
  }, [onNetworkStatusChange]);

  // Start polling for a specific business
  const startBusinessPolling = useCallback((businessId: string) => {
    // Clean up existing manager
    const existingCleanup = cleanupFunctions.current.get(businessId);
    if (existingCleanup) {
      existingCleanup();
    }
    
    const existingManager = pollingManagers.current.get(businessId);
    if (existingManager) {
      existingManager.destroy();
    }
    
    // Create new manager
    const manager = new NotificationPollingManager();
    pollingManagers.current.set(businessId, manager);
    
    // Start polling
    const cleanup = manager.startCountPolling(
      businessId,
      onCountUpdate || (() => {}),
      onError || (() => {}),
      enhancedNetworkCallback
    );
    
    cleanupFunctions.current.set(businessId, cleanup);
    setPollingStatus(prev => new Map(prev).set(businessId, true));
  }, [onCountUpdate, onError, enhancedNetworkCallback]);

  // Stop polling for a specific business
  const stopBusinessPolling = useCallback((businessId: string) => {
    const cleanup = cleanupFunctions.current.get(businessId);
    if (cleanup) {
      cleanup();
      cleanupFunctions.current.delete(businessId);
    }
    
    const manager = pollingManagers.current.get(businessId);
    if (manager) {
      manager.destroy();
      pollingManagers.current.delete(businessId);
    }
    
    setPollingStatus(prev => {
      const newStatus = new Map(prev);
      newStatus.delete(businessId);
      return newStatus;
    });
  }, []);

  // Update polling when businessIds change
  useEffect(() => {
    // Start polling for new businesses
    businessIds.forEach(businessId => {
      if (!pollingManagers.current.has(businessId)) {
        startBusinessPolling(businessId);
      }
    });
    
    // Stop polling for removed businesses
    const currentBusinessIds = new Set(businessIds);
    pollingManagers.current.forEach((_, businessId) => {
      if (!currentBusinessIds.has(businessId)) {
        stopBusinessPolling(businessId);
      }
    });
  }, [businessIds, startBusinessPolling, stopBusinessPolling]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupFunctions.current.forEach(cleanup => cleanup());
      pollingManagers.current.forEach(manager => manager.destroy());
      cleanupFunctions.current.clear();
      pollingManagers.current.clear();
    };
  }, []);

  // Invalidate count for specific business
  const invalidateCount = useCallback((businessId: string) => {
    const manager = pollingManagers.current.get(businessId);
    if (manager) {
      manager.invalidateCount();
    }
  }, []);

  // Set dialog open state for specific business
  const setDialogOpen = useCallback((businessId: string, isOpen: boolean) => {
    const manager = pollingManagers.current.get(businessId);
    if (manager) {
      manager.setDialogOpen(isOpen);
    }
  }, []);

  return {
    isOnline,
    pollingStatus: Object.fromEntries(pollingStatus),
    invalidateCount,
    setDialogOpen,
    startBusinessPolling,
    stopBusinessPolling,
  };
}