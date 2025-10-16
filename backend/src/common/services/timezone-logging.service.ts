import { Injectable, Logger } from '@nestjs/common';
import { TimeZoneErrorContext } from './timezone-error-handler.service';

export interface TimeZoneLogEntry {
  timestamp: string;
  level: 'error' | 'warn' | 'info' | 'debug';
  operation: string;
  context: TimeZoneErrorContext;
  message: string;
  data?: any;
  duration?: number;
  success?: boolean;
}

export interface TimeZoneMetrics {
  totalOperations: number;
  successfulOperations: number;
  failedOperations: number;
  averageResponseTime: number;
  errorsByType: Record<string, number>;
  fallbacksUsed: number;
  mostCommonErrors: Array<{ error: string; count: number }>;
}

/**
 * Specialized logging service for timezone operations
 * Implements requirements 3.4, 5.3, 5.4, 7.4
 */
@Injectable()
export class TimeZoneLoggingService {
  private readonly logger = new Logger(TimeZoneLoggingService.name);
  private readonly logEntries: TimeZoneLogEntry[] = [];
  private readonly maxLogEntries = 10000; // Keep last 10k entries in memory

  /**
   * Log timezone operation with structured data
   */
  logOperation(
    level: 'error' | 'warn' | 'info' | 'debug',
    operation: string,
    context: TimeZoneErrorContext,
    message: string,
    data?: any,
    duration?: number,
    success?: boolean,
  ): void {
    const logEntry: TimeZoneLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      operation,
      context,
      message,
      data,
      duration,
      success,
    };

    // Add to in-memory storage
    this.addLogEntry(logEntry);

    // Log using NestJS logger
    const logMessage = this.formatLogMessage(logEntry);
    const logData = this.formatLogData(logEntry);

    switch (level) {
      case 'error':
        this.logger.error(logMessage, logData);
        break;
      case 'warn':
        this.logger.warn(logMessage, logData);
        break;
      case 'info':
        this.logger.log(logMessage, logData);
        break;
      case 'debug':
        this.logger.debug(logMessage, logData);
        break;
    }

    // Send to external monitoring in production
    if (process.env.NODE_ENV === 'production') {
      this.sendToExternalMonitoring(logEntry);
    }
  }

  /**
   * Log timezone error with enhanced context
   */
  logError(
    operation: string,
    context: TimeZoneErrorContext,
    error: Error,
    duration?: number,
  ): void {
    this.logOperation(
      'error',
      operation,
      context,
      error.message,
      {
        errorType: error.constructor.name,
        stack: error.stack,
        ...this.extractErrorDetails(error),
      },
      duration,
      false,
    );
  }

  /**
   * Log timezone warning (e.g., fallback used)
   */
  logWarning(
    operation: string,
    context: TimeZoneErrorContext,
    message: string,
    data?: any,
    duration?: number,
  ): void {
    this.logOperation('warn', operation, context, message, data, duration);
  }

  /**
   * Log successful timezone operation
   */
  logSuccess(
    operation: string,
    context: TimeZoneErrorContext,
    message: string,
    data?: any,
    duration?: number,
  ): void {
    this.logOperation(
      'info',
      operation,
      context,
      message,
      data,
      duration,
      true,
    );
  }

  /**
   * Log timezone validation failure
   */
  logValidationFailure(
    timeZone: string,
    context: TimeZoneErrorContext,
    reason: string,
    fallbackUsed?: string,
  ): void {
    this.logWarning(
      'timezone-validation',
      context,
      `Timezone validation failed: ${reason}`,
      {
        invalidTimeZone: timeZone,
        fallbackUsed,
        validationReason: reason,
      },
    );
  }

  /**
   * Log DST transition handling
   */
  logDSTTransition(
    context: TimeZoneErrorContext,
    transitionType: 'spring-forward' | 'fall-back',
    originalTime: Date,
    resolvedTime: Date,
    timeZone: string,
  ): void {
    this.logWarning(
      'dst-transition',
      context,
      `DST transition handled: ${transitionType}`,
      {
        transitionType,
        originalTime: originalTime.toISOString(),
        resolvedTime: resolvedTime.toISOString(),
        timeZone,
        timeDifference: resolvedTime.getTime() - originalTime.getTime(),
      },
    );
  }

  /**
   * Log timezone conversion performance
   */
  logPerformance(
    operation: string,
    context: TimeZoneErrorContext,
    duration: number,
    success: boolean,
    additionalMetrics?: Record<string, any>,
  ): void {
    const level = duration > 1000 ? 'warn' : 'debug'; // Warn if operation takes > 1s

    this.logOperation(
      level,
      operation,
      context,
      `Operation completed in ${duration}ms`,
      {
        duration,
        success,
        performanceCategory: this.categorizePerformance(duration),
        ...additionalMetrics,
      },
      duration,
      success,
    );
  }

  /**
   * Get timezone operation metrics
   */
  getMetrics(timeRange?: { start: Date; end: Date }): TimeZoneMetrics {
    let entries = this.logEntries;

    // Filter by time range if provided
    if (timeRange) {
      entries = entries.filter((entry) => {
        const entryTime = new Date(entry.timestamp);
        return entryTime >= timeRange.start && entryTime <= timeRange.end;
      });
    }

    const totalOperations = entries.length;
    const successfulOperations = entries.filter(
      (e) => e.success === true,
    ).length;
    const failedOperations = entries.filter((e) => e.success === false).length;

    const durationsWithValues = entries
      .filter((e) => e.duration !== undefined)
      .map((e) => e.duration!);

    const averageResponseTime =
      durationsWithValues.length > 0
        ? durationsWithValues.reduce((sum, duration) => sum + duration, 0) /
          durationsWithValues.length
        : 0;

    // Count errors by type
    const errorsByType: Record<string, number> = {};
    const errorCounts: Record<string, number> = {};

    entries
      .filter((e) => e.level === 'error')
      .forEach((entry) => {
        const errorType = entry.data?.errorType || 'Unknown';
        errorsByType[errorType] = (errorsByType[errorType] || 0) + 1;

        const errorMessage = entry.message;
        errorCounts[errorMessage] = (errorCounts[errorMessage] || 0) + 1;
      });

    const mostCommonErrors = Object.entries(errorCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([error, count]) => ({ error, count }));

    const fallbacksUsed = entries.filter(
      (e) =>
        e.data?.fallbackUsed || e.message.toLowerCase().includes('fallback'),
    ).length;

    return {
      totalOperations,
      successfulOperations,
      failedOperations,
      averageResponseTime,
      errorsByType,
      fallbacksUsed,
      mostCommonErrors,
    };
  }

  /**
   * Get recent error logs for debugging
   */
  getRecentErrors(limit: number = 50): TimeZoneLogEntry[] {
    return this.logEntries
      .filter((entry) => entry.level === 'error')
      .slice(-limit)
      .reverse();
  }

  /**
   * Get logs for specific operation
   */
  getOperationLogs(operation: string, limit: number = 100): TimeZoneLogEntry[] {
    return this.logEntries
      .filter((entry) => entry.operation === operation)
      .slice(-limit)
      .reverse();
  }

  /**
   * Clear old log entries to prevent memory issues
   */
  clearOldLogs(): void {
    if (this.logEntries.length > this.maxLogEntries) {
      const entriesToRemove = this.logEntries.length - this.maxLogEntries;
      this.logEntries.splice(0, entriesToRemove);

      this.logger.debug(`Cleared ${entriesToRemove} old log entries`);
    }
  }

  /**
   * Add log entry to in-memory storage
   */
  private addLogEntry(entry: TimeZoneLogEntry): void {
    this.logEntries.push(entry);

    // Periodically clean up old entries
    if (this.logEntries.length % 1000 === 0) {
      this.clearOldLogs();
    }
  }

  /**
   * Format log message for console output
   */
  private formatLogMessage(entry: TimeZoneLogEntry): string {
    const { operation, context, message } = entry;
    const contextInfo = [
      context.userId && `user:${context.userId}`,
      context.businessId && `business:${context.businessId}`,
      context.originalTimeZone && `tz:${context.originalTimeZone}`,
    ]
      .filter(Boolean)
      .join(' ');

    return `[${operation}] ${message}${contextInfo ? ` (${contextInfo})` : ''}`;
  }

  /**
   * Format log data for structured logging
   */
  private formatLogData(entry: TimeZoneLogEntry): any {
    return {
      operation: entry.operation,
      context: entry.context,
      duration: entry.duration,
      success: entry.success,
      timestamp: entry.timestamp,
      ...entry.data,
    };
  }

  /**
   * Extract additional details from error objects
   */
  private extractErrorDetails(error: Error): Record<string, any> {
    const details: Record<string, any> = {};

    // Extract timezone-specific error details
    if ('timeZone' in error) {
      details.timeZone = (error as any).timeZone;
    }

    if ('date' in error) {
      details.date = (error as any).date;
    }

    if ('transitionType' in error) {
      details.transitionType = (error as any).transitionType;
    }

    return details;
  }

  /**
   * Categorize performance based on duration
   */
  private categorizePerformance(duration: number): string {
    if (duration < 10) return 'excellent';
    if (duration < 50) return 'good';
    if (duration < 200) return 'acceptable';
    if (duration < 1000) return 'slow';
    return 'very-slow';
  }

  /**
   * Send log entry to external monitoring service
   */
  private sendToExternalMonitoring(entry: TimeZoneLogEntry): void {
    // Placeholder for external monitoring integration
    // In production, integrate with services like:
    // - Sentry
    // - DataDog
    // - New Relic
    // - CloudWatch
    // - Elasticsearch/Kibana

    if (entry.level === 'error') {
      // Send errors to error tracking service
      console.log('EXTERNAL_ERROR_TRACKING:', entry);
    }

    if (entry.duration && entry.duration > 1000) {
      // Send performance issues to APM
      console.log('EXTERNAL_APM:', entry);
    }
  }
}
