import { useEffect, useRef, useCallback } from 'react';

interface UseAutoRefreshSlotsProps {
  isEnabled: boolean;
  onRefresh: () => void;
  refreshInterval?: number; // in milliseconds
}

/**
 * Hook to automatically refresh slots when time passes
 * This is particularly useful for today's slots to filter out past time slots
 */
export function useAutoRefreshSlots({
  isEnabled,
  onRefresh,
  refreshInterval = 60000, // Default: 1 minute
}: UseAutoRefreshSlotsProps) {
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastRefreshRef = useRef<number>(0);

  const startAutoRefresh = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      const now = Date.now();
      // Only refresh if enough time has passed since last refresh
      if (now - lastRefreshRef.current >= refreshInterval) {
        lastRefreshRef.current = now;
        onRefresh();
      }
    }, refreshInterval);
  }, [onRefresh, refreshInterval]);

  const stopAutoRefresh = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isEnabled) {
      startAutoRefresh();
    } else {
      stopAutoRefresh();
    }

    return () => {
      stopAutoRefresh();
    };
  }, [isEnabled, startAutoRefresh, stopAutoRefresh]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAutoRefresh();
    };
  }, [stopAutoRefresh]);

  return {
    startAutoRefresh,
    stopAutoRefresh,
  };
}