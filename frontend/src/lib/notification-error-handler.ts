/**
 * Notification Error Handler
 * Centralized error handling for notification operations with retry mechanisms
 */

import { toast } from 'sonner';

export interface NotificationError {
  code: string;
  message: string;
  details?: string;
  retryable?: boolean;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelay?: number;
  maxDelay?: number;
  backoffFactor?: number;
  retryCondition?: (error: any, attempt: number) => boolean;
}

export const NOTIFICATION_ERROR_CODES = {
  // Network errors
  NETWORK_ERROR: 'NETWORK_ERROR',
  CONNECTION_TIMEOUT: 'CONNECTION_TIMEOUT',
  SERVER_UNAVAILABLE: 'SERVER_UNAVAILABLE',
  
  // Authentication errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  
  // Business logic errors
  BUSINESS_NOT_FOUND: 'BUSINESS_NOT_FOUND',
  NOTIFICATION_NOT_FOUND: 'NOTIFICATION_NOT_FOUND',
  INVALID_NOTIFICATION_DATA: 'INVALID_NOTIFICATION_DATA',
  
  // Permission errors
  PERMISSION_DENIED: 'PERMISSION_DENIED',
  INSUFFICIENT_PERMISSIONS: 'INSUFFICIENT_PERMISSIONS',
  
  // Preference errors
  PREFERENCES_UPDATE_FAILED: 'PREFERENCES_UPDATE_FAILED',
  PREFERENCES_LOAD_FAILED: 'PREFERENCES_LOAD_FAILED',
  INVALID_PREFERENCES: 'INVALID_PREFERENCES',
  
  // System errors
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
  QUOTA_EXCEEDED: 'QUOTA_EXCEEDED',
  
  // Unknown errors
  UNKNOWN_ERROR: 'UNKNOWN_ERROR',
} as const;

export const NOTIFICATION_ERRORS: Record<string, NotificationError> = {
  [NOTIFICATION_ERROR_CODES.NETWORK_ERROR]: {
    code: NOTIFICATION_ERROR_CODES.NETWORK_ERROR,
    message: 'Network connection failed',
    details: 'Please check your internet connection and try again.',
    retryable: true,
    severity: 'medium',
  },
  [NOTIFICATION_ERROR_CODES.CONNECTION_TIMEOUT]: {
    code: NOTIFICATION_ERROR_CODES.CONNECTION_TIMEOUT,
    message: 'Request timed out',
    details: 'The server took too long to respond. Please try again.',
    retryable: true,
    severity: 'medium',
  },
  [NOTIFICATION_ERROR_CODES.SERVER_UNAVAILABLE]: {
    code: NOTIFICATION_ERROR_CODES.SERVER_UNAVAILABLE,
    message: 'Server temporarily unavailable',
    details: 'The notification service is temporarily down. Please try again later.',
    retryable: true,
    severity: 'high',
  },
  [NOTIFICATION_ERROR_CODES.UNAUTHORIZED]: {
    code: NOTIFICATION_ERROR_CODES.UNAUTHORIZED,
    message: 'Authentication required',
    details: 'Please log in again to continue receiving notifications.',
    retryable: false,
    severity: 'high',
  },
  [NOTIFICATION_ERROR_CODES.TOKEN_EXPIRED]: {
    code: NOTIFICATION_ERROR_CODES.TOKEN_EXPIRED,
    message: 'Session expired',
    details: 'Your session has expired. Please log in again.',
    retryable: false,
    severity: 'high',
  },
  [NOTIFICATION_ERROR_CODES.BUSINESS_NOT_FOUND]: {
    code: NOTIFICATION_ERROR_CODES.BUSINESS_NOT_FOUND,
    message: 'Business not found',
    details: 'The selected business may no longer exist or you may not have access to it.',
    retryable: false,
    severity: 'medium',
  },
  [NOTIFICATION_ERROR_CODES.NOTIFICATION_NOT_FOUND]: {
    code: NOTIFICATION_ERROR_CODES.NOTIFICATION_NOT_FOUND,
    message: 'Notification not found',
    details: 'This notification may have been deleted or is no longer available.',
    retryable: false,
    severity: 'low',
  },
  [NOTIFICATION_ERROR_CODES.PERMISSION_DENIED]: {
    code: NOTIFICATION_ERROR_CODES.PERMISSION_DENIED,
    message: 'Permission denied',
    details: 'You do not have permission to perform this action.',
    retryable: false,
    severity: 'medium',
  },
  [NOTIFICATION_ERROR_CODES.PREFERENCES_UPDATE_FAILED]: {
    code: NOTIFICATION_ERROR_CODES.PREFERENCES_UPDATE_FAILED,
    message: 'Failed to update notification preferences',
    details: 'Your preferences could not be saved. Please try again.',
    retryable: true,
    severity: 'medium',
  },
  [NOTIFICATION_ERROR_CODES.RATE_LIMIT_EXCEEDED]: {
    code: NOTIFICATION_ERROR_CODES.RATE_LIMIT_EXCEEDED,
    message: 'Too many requests',
    details: 'Please wait a moment before trying again.',
    retryable: true,
    severity: 'low',
  },
  [NOTIFICATION_ERROR_CODES.UNKNOWN_ERROR]: {
    code: NOTIFICATION_ERROR_CODES.UNKNOWN_ERROR,
    message: 'An unexpected error occurred',
    details: 'Please try again or contact support if the problem persists.',
    retryable: true,
    severity: 'medium',
  },
};

export class NotificationErrorHandler {
  /**
   * Parse and categorize an error
   */
  static parseError(error: any): NotificationError {
    // Handle API errors
    if (error?.name === 'ApiError') {
      return this.parseApiError(error);
    }
    
    // Handle network errors
    if (error?.name === 'NetworkError' || error?.message?.includes('fetch')) {
      return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.NETWORK_ERROR];
    }
    
    // Handle timeout errors
    if (error?.name === 'TimeoutError' || error?.message?.includes('timeout')) {
      return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.CONNECTION_TIMEOUT];
    }
    
    // Handle permission errors
    if (error?.message?.includes('permission') || error?.message?.includes('unauthorized')) {
      return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.PERMISSION_DENIED];
    }
    
    // Handle business logic errors
    if (error?.message?.includes('business not found')) {
      return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.BUSINESS_NOT_FOUND];
    }
    
    if (error?.message?.includes('notification not found')) {
      return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.NOTIFICATION_NOT_FOUND];
    }
    
    // Default to unknown error
    return {
      ...NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.UNKNOWN_ERROR],
      details: error?.message || 'An unexpected error occurred.',
    };
  }
  
  /**
   * Parse API-specific errors
   */
  private static parseApiError(error: any): NotificationError {
    const status = error.status || 0;
    
    switch (status) {
      case 401:
        return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.UNAUTHORIZED];
      case 403:
        return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.PERMISSION_DENIED];
      case 404:
        if (error.message?.includes('business')) {
          return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.BUSINESS_NOT_FOUND];
        }
        return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.NOTIFICATION_NOT_FOUND];
      case 429:
        return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.RATE_LIMIT_EXCEEDED];
      case 500:
      case 502:
      case 503:
      case 504:
        return NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.SERVER_UNAVAILABLE];
      default:
        return {
          ...NOTIFICATION_ERRORS[NOTIFICATION_ERROR_CODES.UNKNOWN_ERROR],
          details: error.message || `Server error (${status})`,
        };
    }
  }
  
  /**
   * Execute an operation with retry logic
   */
  static async withRetry<T>(
    operation: () => Promise<T>,
    options: RetryOptions = {}
  ): Promise<T> {
    const {
      maxRetries = 3,
      baseDelay = 1000,
      maxDelay = 10000,
      backoffFactor = 2,
      retryCondition = (error, attempt) => {
        const parsedError = this.parseError(error);
        return parsedError.retryable === true && attempt < maxRetries;
      },
    } = options;
    
    let lastError: any;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error;
        
        // Don't retry on the last attempt or if retry condition fails
        if (attempt === maxRetries || !retryCondition(error, attempt)) {
          break;
        }
        
        // Calculate delay with exponential backoff
        const delay = Math.min(baseDelay * Math.pow(backoffFactor, attempt), maxDelay);
        
        // Add jitter to prevent thundering herd
        const jitteredDelay = delay + Math.random() * 1000;
        
        console.warn(`Notification operation failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${Math.round(jitteredDelay)}ms:`, error);
        
        await new Promise(resolve => setTimeout(resolve, jitteredDelay));
      }
    }
    
    throw lastError;
  }
  
  /**
   * Handle error with user feedback
   */
  static handleError(error: any, context?: string): NotificationError {
    const parsedError = this.parseError(error);
    
    console.error(`Notification error${context ? ` (${context})` : ''}:`, {
      code: parsedError.code,
      message: parsedError.message,
      details: parsedError.details,
      originalError: error,
    });
    
    // Show appropriate toast based on severity
    this.showErrorToast(parsedError, context);
    
    return parsedError;
  }
  
  /**
   * Show error toast with appropriate styling
   */
  private static showErrorToast(error: NotificationError, context?: string) {
    const title = context ? `${context}: ${error.message}` : error.message;
    
    switch (error.severity) {
      case 'critical':
        toast.error(title, {
          description: error.details,
          duration: 10000,
          action: error.retryable ? {
            label: 'Retry',
            onClick: () => window.location.reload(),
          } : undefined,
        });
        break;
        
      case 'high':
        toast.error(title, {
          description: error.details,
          duration: 8000,
        });
        break;
        
      case 'medium':
        toast.warning(title, {
          description: error.details,
          duration: 6000,
        });
        break;
        
      case 'low':
        toast.info(title, {
          description: error.details,
          duration: 4000,
        });
        break;
    }
  }
  
  /**
   * Create a safe operation wrapper
   */
  static createSafeOperation<T extends any[], R>(
    operation: (...args: T) => Promise<R>,
    context?: string,
    retryOptions?: RetryOptions
  ) {
    return async (...args: T): Promise<R | null> => {
      try {
        if (retryOptions) {
          return await this.withRetry(() => operation(...args), retryOptions);
        } else {
          return await operation(...args);
        }
      } catch (error) {
        this.handleError(error, context);
        return null;
      }
    };
  }
  
  /**
   * Check if error is retryable
   */
  static isRetryable(error: any): boolean {
    const parsedError = this.parseError(error);
    return parsedError.retryable === true;
  }
  
  /**
   * Get user-friendly error message
   */
  static getUserMessage(error: any): string {
    const parsedError = this.parseError(error);
    return parsedError.details || parsedError.message;
  }
  
  /**
   * Log error for debugging
   */
  static logError(error: any, context?: string, additionalData?: any) {
    const parsedError = this.parseError(error);
    
    console.group(`🔔 Notification Error${context ? ` - ${context}` : ''}`);
    console.error('Error Code:', parsedError.code);
    console.error('Message:', parsedError.message);
    console.error('Details:', parsedError.details);
    console.error('Severity:', parsedError.severity);
    console.error('Retryable:', parsedError.retryable);
    console.error('Original Error:', error);
    
    if (additionalData) {
      console.error('Additional Data:', additionalData);
    }
    
    console.groupEnd();
  }
}

// Export convenience functions
export const {
  parseError,
  withRetry,
  handleError,
  createSafeOperation,
  isRetryable,
  getUserMessage,
  logError,
} = NotificationErrorHandler;