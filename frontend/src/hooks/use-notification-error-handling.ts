/**
 * Notification Error Handling Hook
 * Provides error handling utilities for notification operations
 */

import { useState, useCallback, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import { 
  NotificationErrorHandler, 
  NotificationError, 
  RetryOptions,
  NOTIFICATION_ERROR_CODES 
} from '@/lib/notification-error-handler';

interface UseNotificationErrorHandlingOptions {
  context?: string;
  showToasts?: boolean;
  maxRetries?: number;
  retryDelay?: number;
  onError?: (error: NotificationError) => void;
  onRetry?: (attempt: number) => void;
  onMaxRetriesReached?: (error: NotificationError) => void;
}

interface NotificationErrorState {
  error: NotificationError | null;
  isRetrying: boolean;
  retryCount: number;
  lastRetryAt: number | null;
}

interface NotificationErrorHandling {
  // State
  error: NotificationError | null;
  isRetrying: boolean;
  retryCount: number;
  hasError: boolean;
  
  // Actions
  handleError: (error: any) => NotificationError;
  clearError: () => void;
  retry: () => Promise<void>;
  executeWithErrorHandling: <T>(operation: () => Promise<T>) => Promise<T | null>;
  executeWithRetry: <T>(operation: () => Promise<T>, options?: RetryOptions) => Promise<T | null>;
  
  // Utilities
  isRetryable: boolean;
  canRetry: boolean;
  getErrorMessage: () => string;
  getRecoveryActions: () => Array<{
    label: string;
    action: () => void;
    disabled?: boolean;
  }>;
}

export function useNotificationErrorHandling(
  options: UseNotificationErrorHandlingOptions = {}
): NotificationErrorHandling {
  const {
    context,
    showToasts = true,
    maxRetries = 3,
    retryDelay = 1000,
    onError,
    onRetry,
    onMaxRetriesReached,
  } = options;

  const [state, setState] = useState<NotificationErrorState>({
    error: null,
    isRetrying: false,
    retryCount: 0,
    lastRetryAt: null,
  });

  const retryTimeoutRef = useRef<NodeJS.Timeout>();
  const lastOperationRef = useRef<(() => Promise<any>) | null>(null);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (retryTimeoutRef.current) {
        clearTimeout(retryTimeoutRef.current);
      }
    };
  }, []);

  // Handle error with parsing and optional toast
  const handleError = useCallback((error: any): NotificationError => {
    const parsedError = NotificationErrorHandler.parseError(error);
    
    setState(prev => ({
      ...prev,
      error: parsedError,
      isRetrying: false,
    }));

    // Log error with context
    NotificationErrorHandler.logError(error, context, {
      retryCount: state.retryCount,
      timestamp: Date.now(),
    });

    // Show toast if enabled
    if (showToasts) {
      const title = context ? `${context}: ${parsedError.message}` : parsedError.message;
      
      switch (parsedError.severity) {
        case 'critical':
        case 'high':
          toast.error(title, {
            description: parsedError.details,
            duration: 8000,
          });
          break;
        case 'medium':
          toast.warning(title, {
            description: parsedError.details,
            duration: 6000,
          });
          break;
        case 'low':
          toast.info(title, {
            description: parsedError.details,
            duration: 4000,
          });
          break;
      }
    }

    // Call error callback
    if (onError) {
      onError(parsedError);
    }

    return parsedError;
  }, [context, showToasts, onError, state.retryCount]);

  // Clear error state
  const clearError = useCallback(() => {
    setState(prev => ({
      ...prev,
      error: null,
      isRetrying: false,
    }));

    if (retryTimeoutRef.current) {
      clearTimeout(retryTimeoutRef.current);
    }
  }, []);

  // Retry last operation
  const retry = useCallback(async () => {
    const { error, retryCount } = state;
    
    if (!error || !error.retryable || !lastOperationRef.current) {
      return;
    }

    if (retryCount >= maxRetries) {
      if (onMaxRetriesReached) {
        onMaxRetriesReached(error);
      }
      return;
    }

    setState(prev => ({
      ...prev,
      isRetrying: true,
      retryCount: prev.retryCount + 1,
      lastRetryAt: Date.now(),
    }));

    if (onRetry) {
      onRetry(retryCount + 1);
    }

    try {
      await lastOperationRef.current();
      
      // Success - clear error
      setState(prev => ({
        ...prev,
        error: null,
        isRetrying: false,
      }));

      if (showToasts) {
        toast.success('Operation completed successfully');
      }
    } catch (retryError) {
      // Handle retry error
      handleError(retryError);
    }
  }, [state, maxRetries, onMaxRetriesReached, onRetry, handleError, showToasts]);

  // Execute operation with basic error handling
  const executeWithErrorHandling = useCallback(async <T>(
    operation: () => Promise<T>
  ): Promise<T | null> => {
    try {
      clearError();
      lastOperationRef.current = operation;
      return await operation();
    } catch (error) {
      handleError(error);
      return null;
    }
  }, [clearError, handleError]);

  // Execute operation with retry logic
  const executeWithRetry = useCallback(async <T>(
    operation: () => Promise<T>,
    retryOptions?: RetryOptions
  ): Promise<T | null> => {
    try {
      clearError();
      lastOperationRef.current = operation;
      
      return await NotificationErrorHandler.withRetry(operation, {
        maxRetries,
        baseDelay: retryDelay,
        ...retryOptions,
      });
    } catch (error) {
      handleError(error);
      return null;
    }
  }, [clearError, handleError, maxRetries, retryDelay]);

  // Get recovery actions based on current error
  const getRecoveryActions = useCallback(() => {
    const { error, retryCount } = state;
    const actions: Array<{ label: string; action: () => void; disabled?: boolean }> = [];

    if (!error) return actions;

    // Retry action
    if (error.retryable && retryCount < maxRetries) {
      actions.push({
        label: state.isRetrying ? 'Retrying...' : 'Try Again',
        action: retry,
        disabled: state.isRetrying,
      });
    }

    // Specific actions based on error code
    switch (error.code) {
      case NOTIFICATION_ERROR_CODES.UNAUTHORIZED:
      case NOTIFICATION_ERROR_CODES.TOKEN_EXPIRED:
        actions.push({
          label: 'Sign In Again',
          action: () => {
            window.location.href = '/auth/login';
          },
        });
        break;

      case NOTIFICATION_ERROR_CODES.PERMISSION_DENIED:
        actions.push({
          label: 'Enable Notifications',
          action: () => {
            if ('Notification' in window) {
              Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                  clearError();
                  toast.success('Notifications enabled');
                }
              });
            }
          },
        });
        break;

      case NOTIFICATION_ERROR_CODES.NETWORK_ERROR:
        actions.push({
          label: 'Check Connection',
          action: () => {
            // Trigger connectivity check
            if (navigator.onLine) {
              retry();
            } else {
              toast.error('No internet connection detected');
            }
          },
        });
        break;

      case NOTIFICATION_ERROR_CODES.BUSINESS_NOT_FOUND:
        actions.push({
          label: 'Refresh Business List',
          action: () => {
            window.location.reload();
          },
        });
        break;
    }

    // Clear error action
    actions.push({
      label: 'Dismiss',
      action: clearError,
    });

    return actions;
  }, [state, maxRetries, retry, clearError]);

  return {
    // State
    error: state.error,
    isRetrying: state.isRetrying,
    retryCount: state.retryCount,
    hasError: state.error !== null,
    
    // Actions
    handleError,
    clearError,
    retry,
    executeWithErrorHandling,
    executeWithRetry,
    
    // Utilities
    isRetryable: state.error?.retryable === true,
    canRetry: state.error?.retryable === true && state.retryCount < maxRetries,
    getErrorMessage: () => state.error?.details || state.error?.message || '',
    getRecoveryActions,
  };
}

// Specialized hooks for common notification operations
export function useNotificationOperationErrorHandling() {
  return useNotificationErrorHandling({
    context: 'Notification Operation',
    showToasts: true,
    maxRetries: 2,
  });
}

export function useNotificationPreferencesErrorHandling() {
  return useNotificationErrorHandling({
    context: 'Notification Preferences',
    showToasts: true,
    maxRetries: 3,
    onError: (error) => {
      // Special handling for preference errors
      if (error.code === NOTIFICATION_ERROR_CODES.PREFERENCES_UPDATE_FAILED) {
        toast.error('Failed to save preferences', {
          description: 'Your notification preferences could not be saved. Please try again.',
          action: {
            label: 'Retry',
            onClick: () => window.location.reload(),
          },
        });
      }
    },
  });
}

export function useNotificationLoadingErrorHandling() {
  return useNotificationErrorHandling({
    context: 'Loading Notifications',
    showToasts: false, // Don't show toasts for loading errors
    maxRetries: 5,
    retryDelay: 2000,
  });
}