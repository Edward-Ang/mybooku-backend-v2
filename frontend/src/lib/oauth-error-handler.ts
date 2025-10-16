/**
 * Comprehensive OAuth error handling utilities for frontend
 */

import { toast } from 'sonner';

export interface OAuthErrorContext {
  component: string;
  operation: string;
  userAgent?: string;
  timestamp: Date;
}

export interface ErrorRecoveryOptions {
  canRetry: boolean;
  retryDelay?: number;
  maxRetries?: number;
  alternativeAuth?: string;
  suggestedAction?: string;
}

export class OAuthErrorHandler {
  private static instance: OAuthErrorHandler;
  private retryAttempts: Map<string, number> = new Map();

  static getInstance(): OAuthErrorHandler {
    if (!OAuthErrorHandler.instance) {
      OAuthErrorHandler.instance = new OAuthErrorHandler();
    }
    return OAuthErrorHandler.instance;
  }

  /**
   * Handle OAuth errors with context and recovery options
   */
  handleError(
    error: any,
    context: OAuthErrorContext,
    onRetry?: () => void,
    onAlternativeAuth?: () => void
  ): ErrorRecoveryOptions {
    // Log error for debugging
    console.error(`OAuth Error in ${context.component}:${context.operation}`, {
      error,
      context,
      timestamp: context.timestamp.toISOString()
    });

    // Determine error type and recovery options
    const recoveryOptions = this.analyzeError(error, context);

    // Show appropriate user notification
    this.showErrorNotification(error, recoveryOptions, onRetry, onAlternativeAuth);

    // Track retry attempts
    const errorKey = `${context.component}:${context.operation}:${error.code}`;
    const attempts = this.retryAttempts.get(errorKey) || 0;
    this.retryAttempts.set(errorKey, attempts + 1);

    return recoveryOptions;
  }

  /**
   * Analyze error and determine recovery options
   */
  private analyzeError(error: any, context: OAuthErrorContext): ErrorRecoveryOptions {
    const errorCode = error.code || error.name || 'UNKNOWN_ERROR';

    switch (errorCode) {
      case 'NETWORK_ERROR':
      case 'NETWORK_CONNECTION_ERROR':
      case 'NETWORK_TIMEOUT_ERROR':
        return {
          canRetry: true,
          retryDelay: this.calculateRetryDelay(errorCode, context),
          maxRetries: 5,
          suggestedAction: 'Check your internet connection and try again'
        };

      case 'RATE_LIMIT_EXCEEDED':
        return {
          canRetry: true,
          retryDelay: error.retryAfter || 60,
          maxRetries: 3,
          alternativeAuth: 'email_password',
          suggestedAction: 'Wait a few minutes or use email authentication'
        };

      case 'TOKEN_EXPIRED':
      case 'TOKEN_INVALID_SIGNATURE':
      case 'INVALID_OAUTH_STATE':
        return {
          canRetry: true,
          maxRetries: 1,
          suggestedAction: 'Restart the authentication process'
        };

      case 'ACCOUNT_CONFLICT':
        return {
          canRetry: false,
          alternativeAuth: 'email_password',
          suggestedAction: error.details?.mode === 'signup' 
            ? 'Sign in with existing account' 
            : 'Create a new account'
        };

      case 'access_denied':
        return {
          canRetry: true,
          maxRetries: 2,
          alternativeAuth: 'email_password',
          suggestedAction: 'Grant permission or use email authentication'
        };

      case 'PROFILE_VALIDATION_FAILED':
        return {
          canRetry: false,
          alternativeAuth: 'email_password',
          suggestedAction: 'Complete your Google profile or sign up manually'
        };

      case 'CSRF_TOKEN_MISMATCH':
        return {
          canRetry: true,
          maxRetries: 1,
          suggestedAction: 'Refresh the page and try again'
        };

      default:
        return {
          canRetry: true,
          retryDelay: 5,
          maxRetries: 3,
          alternativeAuth: 'email_password',
          suggestedAction: 'Try again or use email authentication'
        };
    }
  }

  /**
   * Calculate retry delay with exponential backoff
   */
  private calculateRetryDelay(errorCode: string, context: OAuthErrorContext): number {
    const errorKey = `${context.component}:${context.operation}:${errorCode}`;
    const attempts = this.retryAttempts.get(errorKey) || 0;

    switch (errorCode) {
      case 'NETWORK_ERROR':
        return Math.min(1000 * Math.pow(2, attempts), 30000); // Max 30 seconds
      case 'NETWORK_CONNECTION_ERROR':
        return Math.min(2000 * Math.pow(2, attempts), 60000); // Max 1 minute
      case 'NETWORK_TIMEOUT_ERROR':
        return Math.min(500 * Math.pow(2, attempts), 10000); // Max 10 seconds
      default:
        return Math.min(1000 * Math.pow(2, attempts), 15000); // Max 15 seconds
    }
  }

  /**
   * Show appropriate error notification to user
   */
  private showErrorNotification(
    error: any,
    recoveryOptions: ErrorRecoveryOptions,
    onRetry?: () => void,
    onAlternativeAuth?: () => void
  ): void {
    const errorCode = error.code || 'UNKNOWN_ERROR';
    const message = this.getUserFriendlyMessage(error);

    if (recoveryOptions.canRetry && onRetry) {
      // Show retry notification
      toast.error(message, {
        description: recoveryOptions.suggestedAction,
        action: {
          label: 'Try Again',
          onClick: () => {
            if (recoveryOptions.retryDelay) {
              setTimeout(onRetry, recoveryOptions.retryDelay * 1000);
            } else {
              onRetry();
            }
          }
        },
        duration: 10000
      });
    } else if (recoveryOptions.alternativeAuth && onAlternativeAuth) {
      // Show alternative auth notification
      toast.error(message, {
        description: recoveryOptions.suggestedAction,
        action: {
          label: 'Use Email Instead',
          onClick: onAlternativeAuth
        },
        duration: 15000
      });
    } else {
      // Show basic error notification
      toast.error(message, {
        description: recoveryOptions.suggestedAction,
        duration: 8000
      });
    }
  }

  /**
   * Get user-friendly error message
   */
  private getUserFriendlyMessage(error: any): string {
    const errorCode = error.code || 'UNKNOWN_ERROR';

    const messageMap: Record<string, string> = {
      'NETWORK_ERROR': 'Connection problem',
      'NETWORK_CONNECTION_ERROR': 'Unable to connect',
      'NETWORK_TIMEOUT_ERROR': 'Request timed out',
      'RATE_LIMIT_EXCEEDED': 'Too many attempts',
      'TOKEN_EXPIRED': 'Session expired',
      'TOKEN_INVALID_SIGNATURE': 'Authentication failed',
      'INVALID_OAUTH_STATE': 'Session expired',
      'ACCOUNT_CONFLICT': 'Account already exists',
      'access_denied': 'Permission denied',
      'PROFILE_VALIDATION_FAILED': 'Incomplete Google profile',
      'CSRF_TOKEN_MISMATCH': 'Security check failed',
      'GOOGLE_OAUTH_ERROR': 'Google authentication failed',
      'UNKNOWN_ERROR': 'Something went wrong'
    };

    return messageMap[errorCode] || error.message || 'Authentication failed';
  }

  /**
   * Clear retry attempts for successful operations
   */
  clearRetryAttempts(component: string, operation: string): void {
    const prefix = `${component}:${operation}:`;
    for (const key of this.retryAttempts.keys()) {
      if (key.startsWith(prefix)) {
        this.retryAttempts.delete(key);
      }
    }
  }

  /**
   * Check if maximum retry attempts reached
   */
  isMaxRetriesReached(
    component: string, 
    operation: string, 
    errorCode: string, 
    maxRetries: number
  ): boolean {
    const errorKey = `${component}:${operation}:${errorCode}`;
    const attempts = this.retryAttempts.get(errorKey) || 0;
    return attempts >= maxRetries;
  }

  /**
   * Create error context for tracking
   */
  static createContext(component: string, operation: string): OAuthErrorContext {
    return {
      component,
      operation,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      timestamp: new Date()
    };
  }
}

// Export singleton instance
export const oauthErrorHandler = OAuthErrorHandler.getInstance();

// Export utility functions
export function handleOAuthError(
  error: any,
  context: OAuthErrorContext,
  onRetry?: () => void,
  onAlternativeAuth?: () => void
): ErrorRecoveryOptions {
  return oauthErrorHandler.handleError(error, context, onRetry, onAlternativeAuth);
}

export function clearOAuthRetryAttempts(component: string, operation: string): void {
  oauthErrorHandler.clearRetryAttempts(component, operation);
}

export function isMaxOAuthRetriesReached(
  component: string,
  operation: string,
  errorCode: string,
  maxRetries: number
): boolean {
  return oauthErrorHandler.isMaxRetriesReached(component, operation, errorCode, maxRetries);
}