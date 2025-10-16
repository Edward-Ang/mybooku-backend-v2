"use client";

import React, { createContext, useContext, useReducer, useEffect, useCallback, useRef, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { 
  NotificationContextType, 
  InAppNotification, 
  BusinessNotificationPreferences,
  DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES
} from '@/types/notifications';
import { UseNotificationsResult } from '@/types/notifications';
import { 
  notificationReducer, 
  initialNotificationState, 
  createNotification 
} from '@/lib/notification-reducer';
import { inAppNotificationService } from '@/lib/in-app-notification-service';
import { WeekFilterService } from '@/lib/week-filter-service';
import { useNotificationPolling } from '@/hooks/use-notification-polling';


// Context
const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

// Provider Props
interface NotificationContextProviderProps {
  children: React.ReactNode;
}

export function NotificationContextProvider({ children }: NotificationContextProviderProps) {
  const [state, dispatch] = useReducer(notificationReducer, initialNotificationState);
  const subscriptionsRef = useRef<Map<string, () => void>>(new Map());
  const pollingCleanupRef = useRef<(() => void) | null>(null);

  /**
   * Handle errors with business-specific context
   */
  const handleError = useCallback((error: unknown, context: string, businessId?: string) => {
    const message = error instanceof Error ? error.message : `Failed to ${context}`;
    console.error(`Notification error (${context}):`, error);
    
    if (businessId) {
      dispatch({ type: 'SET_BUSINESS_ERROR', payload: { businessId, error: message } });
    } else {
      dispatch({ type: 'SET_GLOBAL_ERROR', payload: message });
    }
    
    return message;
  }, []);

  /**
   * Get current business state or create initial state
   */
  const getCurrentBusinessState = useCallback((businessId: string) => {
    return state.businessStates.get(businessId) || {
      notifications: [],
      unreadCount: 0,
      lastFetch: 0,
      isLoading: false,
      error: null,
      preferences: DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES,
      isUpdatingPreferences: false,
    };
  }, [state.businessStates]);

  /**
   * Load notifications for a specific business
   */
  const loadNotifications = useCallback(async (businessId: string) => {
    try {
      dispatch({ type: 'SET_BUSINESS_LOADING', payload: { businessId, loading: true } });
      
      const response = await inAppNotificationService.getNotifications(businessId);
      
      // Filter to current week only (use timestamp field)
      const currentWeekNotifications = response.notifications.filter((n: InAppNotification) =>
        WeekFilterService.isTimestampInCurrentWeek(n.timestamp)
      );
      
      dispatch({ 
        type: 'SET_BUSINESS_NOTIFICATIONS', 
        payload: { businessId, notifications: currentWeekNotifications } 
      });
      dispatch({ 
        type: 'SET_BUSINESS_LAST_FETCH', 
        payload: { businessId, timestamp: Date.now() } 
      });
    } catch (error) {
      handleError(error, 'load notifications', businessId);
    }
  }, [handleError]);

  /**
   * Refresh notifications for a specific business
   */
  const refreshNotifications = useCallback(async (businessId: string) => {
    await loadNotifications(businessId);
  }, [loadNotifications]);

  /**
   * Handle count updates from smart polling
   */
  const handleCountUpdate = useCallback((businessId: string, count: number) => {
    dispatch({ 
      type: 'SET_BUSINESS_UNREAD_COUNT', 
      payload: { businessId, count } 
    });
  }, []);

  /**
   * Handle polling errors
   */
  const handlePollingError = useCallback((businessId: string, error: Error) => {
    handleError(error, 'poll notification count', businessId);
  }, [handleError]);

  /**
   * Handle network status changes
   */
  const handleNetworkStatusChange = useCallback((isOnline: boolean) => {
    if (isOnline) {
      console.log('Network restored - notification polling will resume');
    } else {
      console.log('Network lost - notification polling paused');
    }
  }, []);

  // Smart polling integration
  const polling = useNotificationPolling({
    businessId: state.currentBusinessId || '',
    onCountUpdate: handleCountUpdate,
    onError: handlePollingError,
    onNetworkStatusChange: handleNetworkStatusChange,
    autoStart: false, // We'll start manually when business is set
  });

  // Start/stop polling when current business changes to ensure correct businessId is used
  useEffect(() => {
    if (state.currentBusinessId) {
      polling.stopPolling();
      polling.startPolling();
    } else {
      polling.stopPolling();
    }
  }, [state.currentBusinessId, polling.startPolling, polling.stopPolling]);

  /**
   * Mark notification as read
   */
  const markAsRead = useCallback(async (notificationId: string, businessId?: string) => {
    const targetBusinessId = businessId || state.currentBusinessId;
    if (!targetBusinessId) return;

    try {
      // Update state immediately (optimistic update)
      dispatch({ 
        type: 'MARK_BUSINESS_NOTIFICATION_READ', 
        payload: { businessId: targetBusinessId, notificationId } 
      });
      
      // Update server
      await inAppNotificationService.markAsRead(notificationId);
      
      // Invalidate count to get immediate update
      polling.invalidateCount();
    } catch (error) {
      handleError(error, 'mark notification as read', targetBusinessId);
      // Revert optimistic update by refetching
      loadNotifications(targetBusinessId);
    }
  }, [state.currentBusinessId, handleError, loadNotifications, polling]);

  /**
   * Mark all notifications as read for a business
   */
  const markAllAsRead = useCallback(async (businessId?: string) => {
    const targetBusinessId = businessId || state.currentBusinessId;
    if (!targetBusinessId) return;

    try {
      // Update state immediately (optimistic update)
      dispatch({ 
        type: 'MARK_ALL_BUSINESS_NOTIFICATIONS_READ', 
        payload: { businessId: targetBusinessId } 
      });
      
      // Update server
      await inAppNotificationService.markAllAsRead(targetBusinessId);
      
      // Invalidate count to get immediate update
      polling.invalidateCount();
      
      toast.success('All notifications marked as read');
    } catch (error) {
      handleError(error, 'mark all notifications as read', targetBusinessId);
      // Revert optimistic update by refetching
      loadNotifications(targetBusinessId);
    }
  }, [state.currentBusinessId, handleError, loadNotifications, polling]);

  /**
   * Delete a notification
   */
  const deleteNotification = useCallback(async (notificationId: string, businessId?: string) => {
    const targetBusinessId = businessId || state.currentBusinessId;
    if (!targetBusinessId) return;

    try {
      // Update state immediately (optimistic update)
      dispatch({ 
        type: 'DELETE_BUSINESS_NOTIFICATION', 
        payload: { businessId: targetBusinessId, notificationId } 
      });
      
      // Delete from server
      await inAppNotificationService.deleteNotification(notificationId);
      
      // Invalidate count to get immediate update
      polling.invalidateCount();
      
      toast.success('Notification deleted');
    } catch (error) {
      handleError(error, 'delete notification', targetBusinessId);
      // Revert optimistic update by refetching
      loadNotifications(targetBusinessId);
    }
  }, [state.currentBusinessId, handleError, loadNotifications, polling]);

  /**
   * Update notification preferences for a business
   */
  const updatePreferences = useCallback(async (
    businessId: string,
    partialPreferences: Partial<BusinessNotificationPreferences>
  ) => {
    const currentState = getCurrentBusinessState(businessId);
    const previousPreferences = currentState.preferences;
    
    try {
      dispatch({ 
        type: 'SET_BUSINESS_UPDATING_PREFERENCES', 
        payload: { businessId, updating: true } 
      });
      
      // Optimistic update
      const newPreferences = { ...previousPreferences, ...partialPreferences };
      dispatch({ 
        type: 'SET_BUSINESS_PREFERENCES', 
        payload: { businessId, preferences: newPreferences } 
      });
      
      // Update server
      await inAppNotificationService.updatePreferences(businessId, newPreferences);
      
      toast.success('Notification preferences updated');
    } catch (error) {
      // Revert optimistic update
      dispatch({ 
        type: 'SET_BUSINESS_PREFERENCES', 
        payload: { businessId, preferences: previousPreferences } 
      });
      handleError(error, 'update notification preferences', businessId);
      throw error; // Re-throw for component error handling
    }
  }, [getCurrentBusinessState, handleError]);

  /**
   * Get preferences for a business
   */
  const getPreferences = useCallback((businessId: string): BusinessNotificationPreferences | null => {
    const businessState = state.businessStates.get(businessId);
    return businessState?.preferences || null;
  }, [state.businessStates]);

  /**
   * Get badge count for a business
   */
  const getBadgeCount = useCallback((businessId: string): number => {
    const businessState = state.businessStates.get(businessId);
    return businessState?.unreadCount || 0;
  }, [state.businessStates]);

  /**
   * Clear badge for a business (mark all as read)
   */
  const clearBadge = useCallback((businessId: string) => {
    markAllAsRead(businessId);
  }, [markAllAsRead]);

  /**
   * Switch current business context
   */
  const switchBusiness = useCallback((businessId: string) => {
    const previousBusinessId = state.currentBusinessId;
    // Avoid redundant state updates if business hasn't changed
    if (previousBusinessId === businessId) {
      return;
    }
    
    dispatch({ type: 'SET_CURRENT_BUSINESS', payload: businessId });
    
    // Initialize business state if it doesn't exist
    if (!state.businessStates.has(businessId)) {
      const initialState = {
        notifications: [],
        unreadCount: 0,
        lastFetch: 0,
        isLoading: false,
        error: null,
        preferences: DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES,
        isUpdatingPreferences: false,
      };
      dispatch({ 
        type: 'INIT_BUSINESS_STATE', 
        payload: { businessId, state: initialState } 
      });
      
      // Load preferences for the new business (notifications load only when dialog opens)
      loadPreferences(businessId);
    }
    
    // Polling start is handled by useEffect watching currentBusinessId
  }, [state.businessStates, state.currentBusinessId, loadNotifications, polling]);

  /**
   * Load preferences for a business
   */
  const loadPreferences = useCallback(async (businessId: string) => {
    try {
      const preferences = await inAppNotificationService.getPreferences(businessId);
      dispatch({ 
        type: 'SET_BUSINESS_PREFERENCES', 
        payload: { businessId, preferences } 
      });
    } catch (error) {
      handleError(error, 'load preferences', businessId);
      // Use default preferences on error
      dispatch({ 
        type: 'SET_BUSINESS_PREFERENCES', 
        payload: { businessId, preferences: DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES } 
      });
    }
  }, [handleError]);

  /**
   * Clear error state
   */
  const clearError = useCallback(() => {
    if (state.currentBusinessId) {
      dispatch({ 
        type: 'CLEAR_BUSINESS_ERROR', 
        payload: { businessId: state.currentBusinessId } 
      });
    } else {
      dispatch({ type: 'CLEAR_GLOBAL_ERROR' });
    }
  }, [state.currentBusinessId]);

  /**
   * Subscribe to real-time updates for a business
   */
  const subscribeToUpdates = useCallback((businessId: string): (() => void) => {
    // Clean up existing subscription if any
    const existingCleanup = subscriptionsRef.current.get(businessId);
    if (existingCleanup) {
      existingCleanup();
    }

    // Create new subscription
    const cleanup = inAppNotificationService.subscribeToUpdates(businessId, (notification) => {
      // Only add if it's from current week
      if (WeekFilterService.isTimestampInCurrentWeek(notification.timestamp)) {
        dispatch({
          type: 'ADD_BUSINESS_NOTIFICATION',
          payload: { businessId, notification }
        });
        
        // Show toast for new notifications
        toast.info(notification.title, {
          description: notification.message,
        });
      }
    });

    // Ensure cleanup is a function
    const safeCleanup = typeof cleanup === 'function' ? cleanup : () => {};
    subscriptionsRef.current.set(businessId, safeCleanup);
    return safeCleanup;
  }, []);

  /**
   * Set dialog open state for smart polling
   */
  const setDialogOpen = useCallback((isOpen: boolean) => {
    polling.setDialogOpen(isOpen);
  }, [polling]);

  /**
   * Initialize the notification system
   */
  const initializeNotificationSystem = useCallback(async () => {
    try {
      dispatch({ type: 'SET_INITIALIZED', payload: true });
      console.log('In-app notification system initialized');
    } catch (error) {
      handleError(error, 'initialize notification system');
    }
  }, [handleError]);

  /**
   * Initialize on mount
   */
  useEffect(() => {
    initializeNotificationSystem();

    // Cleanup on unmount
    return () => {
      // Clean up all subscriptions
      subscriptionsRef.current.forEach((cleanup) => {
        if (typeof cleanup === 'function') {
          cleanup();
        }
      });
      subscriptionsRef.current.clear();
      
      // Stop polling
      polling.stopPolling();
    };
  }, [initializeNotificationSystem]);

  // Removed background fetches to ensure notifications are only fetched when dialog opens

  /**
   * Set up subscriptions when current business changes
   */
  useEffect(() => {
    if (state.currentBusinessId) {
      subscribeToUpdates(state.currentBusinessId as string);
    }
  }, [state.currentBusinessId, subscribeToUpdates]);

  // Get current business state for context
  const currentBusinessState = state.currentBusinessId 
    ? getCurrentBusinessState(state.currentBusinessId as string)
    : {
        notifications: [],
        unreadCount: 0,
        lastFetch: 0,
        isLoading: false,
        error: null,
        preferences: DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES,
        isUpdatingPreferences: false,
      };

  // Context value
  const contextValue: NotificationContextType = {
    // State (current business)
    notifications: currentBusinessState.notifications,
    unreadCount: currentBusinessState.unreadCount,
    preferences: currentBusinessState.preferences,
    isLoading: currentBusinessState.isLoading,
    isUpdatingPreferences: currentBusinessState.isUpdatingPreferences,
    error: currentBusinessState.error || state.globalError,
    lastFetch: currentBusinessState.lastFetch,
    currentBusinessId: state.currentBusinessId,
    
    // Per-business actions
    loadNotifications,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    refreshNotifications,
    
    // Preference management
    updatePreferences,
    getPreferences,
    
    // Badge management
    getBadgeCount,
    clearBadge,
    
    // Utility actions
    clearError,
    switchBusiness,
    setDialogOpen,
    
    // Real-time updates
    subscribeToUpdates,
  };

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}

/**
 * Hook to use notification context
 */
export function useNotificationContext(): NotificationContextType {
  const context = useContext(NotificationContext);

  if (context === undefined) {
    throw new Error('useNotificationContext must be used within a NotificationContextProvider');
  }

  return context;
}

/**
 * Hook for notification preferences for a specific business
 */
export function useNotificationPreferences(businessId?: string) {
  const { 
    preferences, 
    updatePreferences, 
    isUpdatingPreferences, 
    getPreferences,
    currentBusinessId 
  } = useNotificationContext();
  
  const targetBusinessId: string | undefined = businessId ?? (currentBusinessId ?? undefined);
  const businessPreferences = targetBusinessId ? getPreferences(targetBusinessId) : preferences;
  
  return {
    preferences: businessPreferences,
    updatePreferences: (prefs: Partial<BusinessNotificationPreferences>) => 
      targetBusinessId ? updatePreferences(targetBusinessId, prefs) : Promise.reject('No business selected'),
    isUpdating: isUpdatingPreferences,
    businessId: targetBusinessId,
  };
}

/**
 * Hook for notification list for a specific business
 */
export function useNotifications(businessId?: string): UseNotificationsResult {
  const { 
    notifications, 
    unreadCount, 
    isLoading, 
    error,
    markAsRead, 
    markAllAsRead, 
    deleteNotification,
    refreshNotifications,
    getBadgeCount,
    currentBusinessId,
    switchBusiness,
    loadNotifications,
    setDialogOpen,
    subscribeToUpdates
  } = useNotificationContext();
  
  const targetBusinessId: string | undefined = businessId ?? (currentBusinessId ?? undefined);
  
  // Initialize business state if it doesn't exist and we have a businessId
  useEffect(() => {
    if (targetBusinessId && targetBusinessId !== currentBusinessId) {
      // Switch to this business context (this will trigger loadNotifications)
      switchBusiness(targetBusinessId);
    }
  }, [targetBusinessId, currentBusinessId, switchBusiness]);
  
  // Provide stable function identities to avoid infinite effect loops
  const markAsReadCb = React.useCallback(
    (notificationId: string) => markAsRead(notificationId, targetBusinessId),
    [markAsRead, targetBusinessId]
  );
  const markAllAsReadCb = React.useCallback(
    () => markAllAsRead(targetBusinessId),
    [markAllAsRead, targetBusinessId]
  );
  const deleteNotificationCb = React.useCallback(
    (notificationId: string) => deleteNotification(notificationId, targetBusinessId),
    [deleteNotification, targetBusinessId]
  );
  const refreshCb = React.useCallback(
    () => (targetBusinessId ? refreshNotifications(targetBusinessId) : Promise.resolve()),
    [refreshNotifications, targetBusinessId]
  );
  const loadCb = React.useCallback(
    () => (targetBusinessId ? loadNotifications(targetBusinessId) : Promise.resolve()),
    [loadNotifications, targetBusinessId]
  );
  const subscribeCb = React.useCallback(
    () => (targetBusinessId ? subscribeToUpdates(targetBusinessId) : () => {}),
    [subscribeToUpdates, targetBusinessId]
  );
  
  return {
    notifications: targetBusinessId === currentBusinessId ? notifications : [],
    unreadCount: targetBusinessId ? getBadgeCount(targetBusinessId) : 0,
    isLoading,
    error,
    markAsRead: markAsReadCb,
    markAllAsRead: markAllAsReadCb,
    deleteNotification: deleteNotificationCb,
    refresh: refreshCb,
    businessId: targetBusinessId,
    setDialogOpen,
    load: loadCb,
    subscribe: subscribeCb
  };
}

/**
 * Hook for managing per-business notification state
 */
export function useBusinessNotifications(businessId: string) {
  const context = useNotificationContext();
  
  useEffect(() => {
    // Switch to this business context and load data if different
    if (context.currentBusinessId !== businessId) {
      context.switchBusiness(businessId);
    }
  }, [businessId, context]);
  
  return {
    ...context,
    businessId,
    notifications: context.currentBusinessId === businessId ? context.notifications : [],
    unreadCount: context.getBadgeCount(businessId),
    preferences: context.getPreferences(businessId),
    loadNotifications: () => context.loadNotifications(businessId),
    refreshNotifications: () => context.refreshNotifications(businessId),
    updatePreferences: (prefs: Partial<BusinessNotificationPreferences>) => 
      context.updatePreferences(businessId, prefs),
  };
}
/*
*
 * Hook for notification badge count across all businesses
 */
export function useNotificationBadges() {
  const { getBadgeCount } = useNotificationContext();
  
  return {
    getBadgeCount,
    getTotalBadgeCount: (businessIds: string[]) => 
      businessIds.reduce((total, id) => total + getBadgeCount(id), 0),
  };
}

/**
 * Hook for current week notification filtering
 */
export function useCurrentWeekNotifications(businessId?: string) {
  const { notifications, currentBusinessId } = useNotificationContext();
  const targetBusinessId = businessId || currentBusinessId;
  
  const currentWeekNotifications = useMemo(() => {
    if (targetBusinessId !== currentBusinessId) return [];
    return notifications.filter((n) => WeekFilterService.isTimestampInCurrentWeek(n.timestamp));
  }, [notifications, targetBusinessId, currentBusinessId]);
  
  const weekRange = useMemo(() => WeekFilterService.getCurrentWeek(), []);
  
  return {
    notifications: currentWeekNotifications,
    weekRange,
    weekRangeString: WeekFilterService.getWeekRangeString(weekRange),
    isEmpty: currentWeekNotifications.length === 0,
  };
}

/**
 * Hook for notification operations with error handling
 */
export function useNotificationOperations(businessId?: string) {
  const context = useNotificationContext();
  const targetBusinessId: string | undefined = businessId ?? (context.currentBusinessId ?? undefined);
  
  const [isOperating, setIsOperating] = useState(false);
  const [operationError, setOperationError] = useState<string | null>(null);
  
  const executeOperation = useCallback(async (
    operation: () => Promise<void>,
    operationName: string
  ) => {
    if (!targetBusinessId) {
      setOperationError('No business selected');
      return;
    }
    
    setIsOperating(true);
    setOperationError(null);
    
    try {
      await operation();
    } catch (error) {
      const message = error instanceof Error ? error.message : `Failed to ${operationName}`;
      setOperationError(message);
      console.error(`Notification operation failed (${operationName}):`, error);
    } finally {
      setIsOperating(false);
    }
  }, [targetBusinessId]);
  
  return {
    isOperating,
    operationError,
    clearOperationError: () => setOperationError(null),
    markAsRead: (notificationId: string) => 
      executeOperation(() => context.markAsRead(notificationId, targetBusinessId), 'mark as read'),
    markAllAsRead: () => 
      executeOperation(() => context.markAllAsRead(targetBusinessId), 'mark all as read'),
    deleteNotification: (notificationId: string) => 
      executeOperation(() => context.deleteNotification(notificationId, targetBusinessId), 'delete notification'),
    refreshNotifications: () => 
      executeOperation(() => targetBusinessId ? context.refreshNotifications(targetBusinessId) : Promise.resolve(), 'refresh notifications'),
  };
}