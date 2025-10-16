/**
 * Frontend timezone error handling utilities
 * Implements requirements 3.4, 5.3, 5.4, 7.4
 */

export interface TimeZoneErrorContext {
  operation: string;
  component?: string;
  userId?: string;
  businessId?: string;
  originalTimeZone?: string;
  targetTimeZone?: string;
  dateTime?: Date;
  userAgent?: string;
}

export interface TimeZoneFallbackResult<T> {
  success: boolean;
  result?: T;
  error?: Error;
  fallbackUsed?: string;
  warnings?: string[];
}

export class TimeZoneError extends Error {
  public readonly context: TimeZoneErrorContext;
  public readonly userFriendlyMessage: string;

  constructor(message: string, context: TimeZoneErrorContext, userFriendlyMessage?: string) {
    super(message);
    this.name = 'TimeZoneError';
    this.context = context;
    this.userFriendlyMessage = userFriendlyMessage || this.createUserFriendlyMessage();
  }

  private createUserFriendlyMessage(): string {
    if (this.message.toLowerCase().includes('invalid timezone')) {
      return 'The selected timezone is not supported. Please choose a different timezone or use automatic detection.';
    }
    
    if (this.message.toLowerCase().includes('dst') || this.message.toLowerCase().includes('daylight')) {
      return 'There was an issue with the selected time due to daylight saving changes. Please choose a different time.';
    }
    
    if (this.message.toLowerCase().includes('conversion')) {
      return 'Unable to convert between timezones. Please check your timezone settings and try again.';
    }
    
    return 'There was an issue processing timezone information. Please try again or contact support.';
  }
}

/**
 * Frontend timezone error handler service
 */
export class TimeZoneErrorHandler {
  private readonly fallbackTimeZones = ['UTC', 'America/New_York', 'Europe/London'];
  private readonly maxRetryAttempts = 3;

  /**
   * Handle invalid timezone with fallback strategies
   */
  handleInvalidTimeZone(
    timeZone: string,
    context: TimeZoneErrorContext,
    fallbackTimeZone?: string
  ): TimeZoneFallbackResult<string> {
    this.logError('Invalid timezone detected', {
      ...context,
      invalidTimeZone: timeZone,
      fallbackTimeZone,
    });

    // Try provided fallback first
    if (fallbackTimeZone && this.isValidTimeZoneQuick(fallbackTimeZone)) {
      return {
        success: true,
        result: fallbackTimeZone,
        fallbackUsed: fallbackTimeZone,
        warnings: [`Invalid timezone '${timeZone}' replaced with '${fallbackTimeZone}'`],
      };
    }

    // Try browser detected timezone
    try {
      const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (this.isValidTimeZoneQuick(browserTimeZone)) {
        return {
          success: true,
          result: browserTimeZone,
          fallbackUsed: browserTimeZone,
          warnings: [`Invalid timezone '${timeZone}' replaced with browser detected '${browserTimeZone}'`],
        };
      }
    } catch (error) {
      console.warn('Failed to detect browser timezone:', error);
    }

    // Try system fallbacks
    for (const fallback of this.fallbackTimeZones) {
      if (this.isValidTimeZoneQuick(fallback)) {
        return {
          success: true,
          result: fallback,
          fallbackUsed: fallback,
          warnings: [`Invalid timezone '${timeZone}' replaced with system fallback '${fallback}'`],
        };
      }
    }

    // Last resort - return UTC
    return {
      success: true,
      result: 'UTC',
      fallbackUsed: 'UTC',
      warnings: [`Invalid timezone '${timeZone}' replaced with UTC as last resort`],
    };
  }

  /**
   * Handle timezone conversion errors with retry logic
   */
  async handleConversionError<T>(
    operation: () => Promise<T> | T,
    context: TimeZoneErrorContext,
    retryCount: number = 0
  ): Promise<TimeZoneFallbackResult<T>> {
    try {
      const result = await operation();
      return {
        success: true,
        result,
      };
    } catch (error) {
      this.logError('Timezone conversion error', {
        ...context,
        error: error instanceof Error ? error.message : String(error),
        retryCount,
      });

      // If it's a timezone validation error, try fallback
      if (error instanceof Error && error.message.toLowerCase().includes('timezone')) {
        if (context.originalTimeZone) {
          const fallbackResult = this.handleInvalidTimeZone(
            context.originalTimeZone,
            context,
            context.targetTimeZone || 'UTC'
          );
          
          if (fallbackResult.success && retryCount < this.maxRetryAttempts) {
            // Retry with fallback timezone
            const newContext = {
              ...context,
              originalTimeZone: fallbackResult.result,
              targetTimeZone: fallbackResult.result,
            };
            
            return this.handleConversionError(operation, newContext, retryCount + 1);
          }
        }
      }

      // For other errors, retry if we haven't exceeded max attempts
      if (retryCount < this.maxRetryAttempts) {
        await this.delay(Math.pow(2, retryCount) * 1000); // Exponential backoff
        return this.handleConversionError(operation, context, retryCount + 1);
      }

      return {
        success: false,
        error: error instanceof Error ? error : new Error(String(error)),
        warnings: [`Failed to perform timezone operation after ${retryCount + 1} attempts`],
      };
    }
  }

  /**
   * Create user-friendly error messages
   */
  createUserFriendlyMessage(error: Error, context: TimeZoneErrorContext): string {
    if (error.message.toLowerCase().includes('invalid timezone')) {
      return 'The selected timezone is not supported. Please choose a valid timezone from the dropdown or use automatic detection.';
    }

    if (error.message.toLowerCase().includes('dst') || 
        error.message.toLowerCase().includes('daylight') ||
        error.message.toLowerCase().includes('ambiguous')) {
      return 'The selected time conflicts with daylight saving time changes. Please choose a different time.';
    }

    if (error.message.toLowerCase().includes('conversion') ||
        error.message.toLowerCase().includes('convert')) {
      return 'Unable to process the timezone information. Please check your settings and try again.';
    }

    if (error.message.toLowerCase().includes('network') ||
        error.message.toLowerCase().includes('fetch') ||
        error.message.toLowerCase().includes('connection')) {
      return 'Network error while processing timezone data. Please check your connection and try again.';
    }

    // Generic timezone error
    if (error.message.toLowerCase().includes('timezone') || 
        error.message.toLowerCase().includes('time zone')) {
      return 'There was an issue with timezone processing. Please try again or contact support.';
    }

    return 'An unexpected error occurred. Please try again or contact support if the problem persists.';
  }

  /**
   * Validate timezone with enhanced error information
   */
  validateTimeZoneWithContext(
    timeZone: string,
    context: TimeZoneErrorContext
  ): TimeZoneFallbackResult<boolean> {
    try {
      if (!timeZone || timeZone.trim() === '') {
        throw new TimeZoneError('Empty timezone', context);
      }

      // Quick validation using Intl API
      Intl.DateTimeFormat(undefined, { timeZone });
      
      return {
        success: true,
        result: true,
      };
    } catch (error) {
      this.logError('Timezone validation failed', {
        ...context,
        timeZone,
        error: error instanceof Error ? error.message : String(error),
      });

      return {
        success: false,
        error: new TimeZoneError(`Invalid timezone: ${timeZone}`, context),
        warnings: [`Timezone validation failed for: ${timeZone}`],
      };
    }
  }

  /**
   * Handle API errors related to timezone
   */
  handleApiError(error: any, context: TimeZoneErrorContext): TimeZoneError {
    let message = 'API error occurred';
    let userFriendlyMessage = 'An error occurred while communicating with the server.';

    if (error.response?.data?.message) {
      message = error.response.data.message;
    } else if (error.message) {
      message = error.message;
    }

    // Create user-friendly message based on error content
    if (message.toLowerCase().includes('invalid timezone')) {
      userFriendlyMessage = 'The timezone information is invalid. Please select a valid timezone.';
    } else if (message.toLowerCase().includes('dst') || message.toLowerCase().includes('daylight')) {
      userFriendlyMessage = 'There was an issue with daylight saving time. Please try a different time.';
    } else if (message.toLowerCase().includes('network') || error.code === 'NETWORK_ERROR') {
      userFriendlyMessage = 'Network connection error. Please check your internet connection and try again.';
    } else if (error.response?.status === 400) {
      userFriendlyMessage = 'Invalid request. Please check your input and try again.';
    } else if (error.response?.status === 500) {
      userFriendlyMessage = 'Server error occurred. Please try again later or contact support.';
    }

    return new TimeZoneError(message, context, userFriendlyMessage);
  }

  /**
   * Get comprehensive error report for debugging
   */
  getErrorReport(error: Error, context: TimeZoneErrorContext): object {
    return {
      timestamp: new Date().toISOString(),
      errorType: error.constructor.name,
      message: error.message,
      context,
      stack: error.stack,
      browserInfo: {
        userAgent: navigator.userAgent,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        language: navigator.language,
        platform: navigator.platform,
      },
      url: window.location.href,
    };
  }

  /**
   * Log timezone-related errors
   */
  private logError(message: string, data: any): void {
    const logData = {
      timestamp: new Date().toISOString(),
      ...data,
    };

    console.error(`[TimeZoneErrorHandler] ${message}`, logData);

    // In production, you might want to send this to an external monitoring service
    if (process.env.NODE_ENV === 'production') {
      this.sendToMonitoring(message, logData);
    }
  }

  /**
   * Quick timezone validation without throwing errors
   */
  private isValidTimeZoneQuick(timeZone: string): boolean {
    try {
      Intl.DateTimeFormat(undefined, { timeZone });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Delay utility for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Send error data to external monitoring service
   */
  private sendToMonitoring(message: string, data: any): void {
    // Placeholder for external monitoring integration
    // In a real application, you would integrate with services like:
    // - Sentry
    // - LogRocket
    // - DataDog RUM
    // - Google Analytics Events
    console.log('MONITORING:', { message, data });
  }
}

// Export singleton instance
export const timeZoneErrorHandler = new TimeZoneErrorHandler();

/**
 * React hook for timezone error handling
 */
export function useTimeZoneErrorHandler() {
  const handleError = (error: Error, context: Partial<TimeZoneErrorContext>) => {
    const fullContext: TimeZoneErrorContext = {
      operation: 'unknown',
      component: 'unknown',
      ...context,
    };

    const timeZoneError = timeZoneErrorHandler.handleApiError(error, fullContext);
    return timeZoneError.userFriendlyMessage;
  };

  const validateTimeZone = (timeZone: string, context: Partial<TimeZoneErrorContext>) => {
    const fullContext: TimeZoneErrorContext = {
      operation: 'validate',
      ...context,
    };

    return timeZoneErrorHandler.validateTimeZoneWithContext(timeZone, fullContext);
  };

  const handleInvalidTimeZone = (
    timeZone: string, 
    context: Partial<TimeZoneErrorContext>,
    fallback?: string
  ) => {
    const fullContext: TimeZoneErrorContext = {
      operation: 'fallback',
      ...context,
    };

    return timeZoneErrorHandler.handleInvalidTimeZone(timeZone, fullContext, fallback);
  };

  return {
    handleError,
    validateTimeZone,
    handleInvalidTimeZone,
    createUserFriendlyMessage: timeZoneErrorHandler.createUserFriendlyMessage.bind(timeZoneErrorHandler),
  };
}