import { Injectable, Logger } from '@nestjs/common';
import {
  InvalidTimeZoneError,
  DSTTransitionError,
  TimeZoneConversionError,
} from './timezone-core.service';

export interface TimeZoneErrorContext {
  operation: string;
  userId?: string;
  businessId?: string;
  requestId?: string;
  userAgent?: string;
  ipAddress?: string;
  originalTimeZone?: string;
  targetTimeZone?: string;
  dateTime?: Date;
}

export interface TimeZoneFallbackResult<T> {
  success: boolean;
  result?: T;
  error?: Error;
  fallbackUsed?: string;
  warnings?: string[];
}

/**
 * Centralized error handling service for timezone operations
 * Implements requirements 3.4, 5.3, 5.4, 7.4
 */
@Injectable()
export class TimeZoneErrorHandlerService {
  private readonly logger = new Logger(TimeZoneErrorHandlerService.name);

  private readonly fallbackTimeZones = [
    'UTC',
    'America/New_York',
    'Europe/London',
  ];
  private readonly maxRetryAttempts = 3;

  /**
   * Handle timezone validation errors with fallback strategies
   */
  handleInvalidTimeZone(
    timeZone: string,
    context: TimeZoneErrorContext,
    fallbackTimeZone?: string,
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
        warnings: [
          `Invalid timezone '${timeZone}' replaced with fallback '${fallbackTimeZone}'`,
        ],
      };
    }

    // Try system fallbacks
    for (const fallback of this.fallbackTimeZones) {
      if (this.isValidTimeZoneQuick(fallback)) {
        return {
          success: true,
          result: fallback,
          fallbackUsed: fallback,
          warnings: [
            `Invalid timezone '${timeZone}' replaced with system fallback '${fallback}'`,
          ],
        };
      }
    }

    // Last resort - return UTC
    return {
      success: true,
      result: 'UTC',
      fallbackUsed: 'UTC',
      warnings: [
        `Invalid timezone '${timeZone}' replaced with UTC as last resort`,
      ],
    };
  }

  /**
   * Handle DST transition errors with suggested alternatives
   */
  handleDSTTransition(
    error: DSTTransitionError,
    context: TimeZoneErrorContext,
    preference: 'earlier' | 'later' = 'earlier',
  ): TimeZoneFallbackResult<Date> {
    this.logError('DST transition error', {
      ...context,
      dstError: {
        date: error.date,
        timeZone: error.timeZone,
        transitionType: error.transitionType,
      },
    });

    try {
      // For spring-forward (gap), suggest the next valid time
      if (error.transitionType === 'spring-forward') {
        const adjustedTime = new Date(error.date.getTime() + 60 * 60 * 1000); // Add 1 hour
        return {
          success: true,
          result: adjustedTime,
          fallbackUsed: 'spring-forward-adjustment',
          warnings: [
            `Time ${error.date.toISOString()} does not exist due to DST spring forward. ` +
              `Adjusted to ${adjustedTime.toISOString()}.`,
          ],
        };
      }

      // For fall-back (overlap), resolve based on preference
      if (error.transitionType === 'fall-back') {
        const adjustmentHours = preference === 'later' ? 1 : 0;
        const adjustedTime = new Date(
          error.date.getTime() + adjustmentHours * 60 * 60 * 1000,
        );
        return {
          success: true,
          result: adjustedTime,
          fallbackUsed: `fall-back-${preference}`,
          warnings: [
            `Ambiguous time ${error.date.toISOString()} during DST fall back. ` +
              `Resolved to ${preference} occurrence: ${adjustedTime.toISOString()}.`,
          ],
        };
      }

      // Unknown transition type - use original time
      return {
        success: true,
        result: error.date,
        fallbackUsed: 'original-time',
        warnings: [
          `Unknown DST transition type. Using original time: ${error.date.toISOString()}.`,
        ],
      };
    } catch (fallbackError) {
      this.logError('Failed to handle DST transition', {
        ...context,
        originalError: error,
        fallbackError,
      });

      return {
        success: false,
        error: fallbackError as Error,
        warnings: [
          `Failed to resolve DST transition for ${error.date.toISOString()}`,
        ],
      };
    }
  }

  /**
   * Handle timezone conversion errors with retry logic
   */
  async handleConversionError<T>(
    operation: () => Promise<T> | T,
    context: TimeZoneErrorContext,
    retryCount: number = 0,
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
        error,
        retryCount,
      });

      // If it's a known timezone error, handle it specifically
      if (error instanceof InvalidTimeZoneError) {
        const fallbackResult = this.handleInvalidTimeZone(
          error.timeZone,
          context,
          context.targetTimeZone || 'UTC',
        );

        if (fallbackResult.success && retryCount < this.maxRetryAttempts) {
          // Retry with fallback timezone
          const newContext = {
            ...context,
            originalTimeZone: fallbackResult.result,
            targetTimeZone: fallbackResult.result,
          };

          return this.handleConversionError(
            operation,
            newContext,
            retryCount + 1,
          );
        }
      }

      if (error instanceof DSTTransitionError) {
        return this.handleDSTTransition(
          error,
          context,
        ) as TimeZoneFallbackResult<T>;
      }

      // For other errors, retry if we haven't exceeded max attempts
      if (retryCount < this.maxRetryAttempts) {
        await this.delay(Math.pow(2, retryCount) * 1000); // Exponential backoff
        return this.handleConversionError(operation, context, retryCount + 1);
      }

      return {
        success: false,
        error: error as Error,
        warnings: [
          `Failed to perform timezone operation after ${retryCount + 1} attempts`,
        ],
      };
    }
  }

  /**
   * Create user-friendly error messages for different error types
   */
  createUserFriendlyMessage(
    error: Error,
    context: TimeZoneErrorContext,
  ): string {
    if (error instanceof InvalidTimeZoneError) {
      return `The timezone "${error.timeZone}" is not supported. Please select a valid timezone from the list or use automatic detection.`;
    }

    if (error instanceof DSTTransitionError) {
      if (error.transitionType === 'spring-forward') {
        return `The selected time does not exist due to daylight saving time changes. Please choose a different time.`;
      }
      if (error.transitionType === 'fall-back') {
        return `The selected time occurs twice due to daylight saving time changes. Please specify which occurrence you prefer.`;
      }
      return `There's an issue with the selected time due to daylight saving time changes. Please choose a different time.`;
    }

    if (error instanceof TimeZoneConversionError) {
      return `Unable to convert time between timezones. Please try again or contact support if the problem persists.`;
    }

    // Generic timezone error
    if (
      error.message.toLowerCase().includes('timezone') ||
      error.message.toLowerCase().includes('time zone')
    ) {
      return `There was an issue processing the timezone information. Please check your timezone settings and try again.`;
    }

    return `An unexpected error occurred while processing time information. Please try again.`;
  }

  /**
   * Validate timezone with enhanced error information
   */
  validateTimeZoneWithContext(
    timeZone: string,
    context: TimeZoneErrorContext,
  ): TimeZoneFallbackResult<boolean> {
    try {
      if (!timeZone || timeZone.trim() === '') {
        throw new InvalidTimeZoneError(
          'Empty timezone',
          this.getSupportedTimeZones(),
        );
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
        error,
      });

      return {
        success: false,
        error: new InvalidTimeZoneError(timeZone, this.getSupportedTimeZones()),
        warnings: [`Timezone validation failed for: ${timeZone}`],
      };
    }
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
      systemInfo: {
        nodeVersion: process.version,
        platform: process.platform,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    };
  }

  /**
   * Log timezone-related errors with structured data
   */
  private logError(message: string, data: any): void {
    const logData = {
      timestamp: new Date().toISOString(),
      ...data,
    };

    this.logger.error(message, logData);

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
   * Get list of supported timezones for fallback
   */
  private getSupportedTimeZones(): string[] {
    return [
      'UTC',
      'America/New_York',
      'America/Chicago',
      'America/Denver',
      'America/Los_Angeles',
      'Europe/London',
      'Europe/Paris',
      'Europe/Berlin',
      'Asia/Tokyo',
      'Asia/Shanghai',
      'Australia/Sydney',
    ];
  }

  /**
   * Delay utility for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Send error data to external monitoring service
   */
  private sendToMonitoring(message: string, data: any): void {
    // Placeholder for external monitoring integration
    // In a real application, you would integrate with services like:
    // - Sentry
    // - DataDog
    // - New Relic
    // - CloudWatch
    console.log('MONITORING:', { message, data });
  }
}
