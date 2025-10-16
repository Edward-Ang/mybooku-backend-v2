import { useState, useCallback, useRef } from 'react';
import { WeeklyAvailability } from '@/components/business/business-availability';
import { AvailabilitySync, SyncOptions, SyncResult, SyncStatus } from '@/lib/availability-sync';
import { toast } from 'sonner';

interface UseAvailabilitySyncOptions extends SyncOptions {
  autoSync?: boolean;
  syncInterval?: number;
  showToasts?: boolean;
}

interface AvailabilitySyncState {
  isSyncing: boolean;
  lastSyncTime: Date | null;
  syncStatus: SyncStatus | null;
  conflicts: SyncResult['conflicts'];
  error: Error | null;
}

export function useAvailabilitySync(
  businessId: string,
  options: UseAvailabilitySyncOptions = {}
) {
  const {
    autoSync = false,
    syncInterval = 30000, // 30 seconds
    showToasts = true,
    ...syncOptions
  } = options;

  const [state, setState] = useState<AvailabilitySyncState>({
    isSyncing: false,
    lastSyncTime: null,
    syncStatus: null,
    conflicts: [],
    error: null
  });

  const syncRef = useRef<AvailabilitySync | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Initialize sync instance
  const getSync = useCallback(() => {
    if (!syncRef.current) {
      syncRef.current = new AvailabilitySync(businessId, {
        ...syncOptions,
        onProgress: (status) => {
          setState(prev => ({ ...prev, syncStatus: status }));
          syncOptions.onProgress?.(status);
        }
      });
    }
    return syncRef.current;
  }, [businessId, syncOptions]);

  // Manual sync function
  const sync = useCallback(async (localData: WeeklyAvailability): Promise<SyncResult> => {
    setState(prev => ({ 
      ...prev, 
      isSyncing: true, 
      error: null,
      syncStatus: { phase: 'fetching', message: 'Starting sync...' }
    }));

    try {
      const syncInstance = getSync();
      const result = await syncInstance.sync(localData);

      setState(prev => ({
        ...prev,
        isSyncing: false,
        lastSyncTime: new Date(),
        conflicts: result.conflicts,
        error: result.error || null,
        syncStatus: result.success 
          ? { phase: 'complete', message: 'Sync completed successfully', progress: 100 }
          : { phase: 'error', message: result.error?.message || 'Sync failed' }
      }));

      if (showToasts) {
        if (result.success) {
          if (result.conflicts.length > 0) {
            toast.success(`Sync completed with ${result.conflicts.length} conflicts resolved`);
          } else {
            toast.success('Data synchronized successfully');
          }
        } else {
          toast.error(`Sync failed: ${result.error?.message || 'Unknown error'}`);
        }
      }

      return result;
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error('Sync failed');
      
      setState(prev => ({
        ...prev,
        isSyncing: false,
        error: errorObj,
        syncStatus: { phase: 'error', message: errorObj.message }
      }));

      if (showToasts) {
        toast.error(`Sync failed: ${errorObj.message}`);
      }

      return {
        success: false,
        conflicts: [],
        error: errorObj
      };
    }
  }, [getSync, showToasts]);

  // Auto-sync functionality
  const startAutoSync = useCallback((localData: WeeklyAvailability) => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      sync(localData);
    }, syncInterval);
  }, [sync, syncInterval]);

  const stopAutoSync = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Force sync (ignores conflicts and uses local data)
  const forceSync = useCallback(async (localData: WeeklyAvailability): Promise<SyncResult> => {
    const syncInstance = getSync();
    
    // Override conflict resolution to always use local data
    const originalOnConflict = syncOptions.onConflict;
    syncOptions.onConflict = () => 'local';
    
    try {
      const result = await sync(localData);
      return result;
    } finally {
      // Restore original conflict resolution
      syncOptions.onConflict = originalOnConflict;
    }
  }, [sync, getSync, syncOptions]);

  // Clear error state
  const clearError = useCallback(() => {
    setState(prev => ({ ...prev, error: null }));
  }, []);

  // Get sync progress percentage
  const getSyncProgress = useCallback((): number => {
    return state.syncStatus?.progress || 0;
  }, [state.syncStatus]);

  // Check if sync is needed (based on last sync time)
  const isSyncNeeded = useCallback((maxAge: number = 300000): boolean => { // 5 minutes default
    if (!state.lastSyncTime) return true;
    return Date.now() - state.lastSyncTime.getTime() > maxAge;
  }, [state.lastSyncTime]);

  // Cleanup on unmount
  const cleanup = useCallback(() => {
    stopAutoSync();
    syncRef.current = null;
  }, [stopAutoSync]);

  return {
    // State
    ...state,
    
    // Actions
    sync,
    forceSync,
    startAutoSync,
    stopAutoSync,
    clearError,
    cleanup,
    
    // Utilities
    getSyncProgress,
    isSyncNeeded,
    
    // Status helpers
    isIdle: !state.isSyncing && !state.error,
    hasConflicts: state.conflicts.length > 0,
    needsAttention: state.error !== null || state.conflicts.length > 0
  };
}

// Utility hook for simple sync operations
export function useSimpleAvailabilitySync(businessId: string) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const sync = useCallback(async (localData: WeeklyAvailability): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const syncInstance = new AvailabilitySync(businessId);
      const result = await syncInstance.sync(localData);
      
      if (!result.success) {
        setError(result.error || new Error('Sync failed'));
        return false;
      }

      return true;
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error('Sync failed');
      setError(errorObj);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [businessId]);

  return {
    sync,
    isLoading,
    error,
    clearError: () => setError(null)
  };
}