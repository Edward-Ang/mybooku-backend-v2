import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TimeZoneCoreService } from './timezone-core.service';
import {
  TimeZoneErrorHandlerService,
  TimeZoneErrorContext,
} from './timezone-error-handler.service';
import { TimeZoneCacheService } from './timezone-cache.service';
import { Business } from '../../business/entities/business.entity';
import { User } from '../../users/entities/user.entity';

// Re-export error classes from core service
export {
  InvalidTimeZoneError,
  DSTTransitionError,
  TimeZoneConversionError,
} from './timezone-core.service';

/**
 * Comprehensive timezone service for handling all timezone operations including database operations
 * Enhanced with comprehensive error handling and validation
 */
@Injectable()
export class TimeZoneService extends TimeZoneCoreService {
  private readonly logger = new Logger(TimeZoneService.name);
  private readonly errorHandler = new TimeZoneErrorHandlerService();

  constructor(
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly cacheService: TimeZoneCacheService,
  ) {
    super();
    // Temporarily disable debug logs to reduce noise
    this.logger['localInstance']?.setLogLevels?.(['log', 'error', 'warn']);
  }

  /**
   * Get business timezone from database with enhanced error handling and caching
   * @param businessId - The business ID
   * @param context - Error context for logging
   * @returns Business timezone string
   */
  async getBusinessTimeZone(
    businessId: string,
    context?: Partial<TimeZoneErrorContext>,
  ): Promise<string> {
    const errorContext: TimeZoneErrorContext = {
      operation: 'getBusinessTimeZone',
      businessId,
      ...context,
    };

    // Check cache first
    const cachedTimeZone =
      this.cacheService.getCachedBusinessTimeZone(businessId);
    if (cachedTimeZone) {
      this.logger.debug(
        `Business timezone cache hit for ${businessId}: ${cachedTimeZone}`,
      );
      return cachedTimeZone;
    }

    try {
      const business = await this.businessRepository.findOne({
        where: { id: businessId },
        select: ['timeZone'],
      });

      if (!business) {
        this.logger.warn(`Business not found: ${businessId}`, errorContext);
        throw new NotFoundException('Business not found');
      }

      const timeZone = business.timeZone || 'UTC';

      // Validate the stored timezone
      const validationResult = this.errorHandler.validateTimeZoneWithContext(
        timeZone,
        errorContext,
      );

      if (!validationResult.success) {
        this.logger.warn(
          `Invalid business timezone detected: ${timeZone}`,
          errorContext,
        );
        const fallbackResult = this.errorHandler.handleInvalidTimeZone(
          timeZone,
          errorContext,
          'UTC',
        );

        if (fallbackResult.success) {
          // Log the fallback usage
          this.logger.warn(
            `Using fallback timezone for business ${businessId}: ${fallbackResult.result}`,
            {
              ...errorContext,
              originalTimeZone: timeZone,
              fallbackTimeZone: fallbackResult.result,
              warnings: fallbackResult.warnings,
            },
          );

          // Cache the fallback result
          this.cacheService.setCachedBusinessTimeZone(
            businessId,
            fallbackResult.result!,
          );
          return fallbackResult.result!;
        }
      }

      // Cache the valid timezone
      this.cacheService.setCachedBusinessTimeZone(businessId, timeZone);
      this.logger.debug(
        `Cached business timezone for ${businessId}: ${timeZone}`,
      );

      return timeZone;
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }

      this.logger.error(`Failed to get business timezone for ${businessId}`, {
        ...errorContext,
        error: error.message,
      });

      // Return UTC as fallback for database errors
      return 'UTC';
    }
  }

  /**
   * Convert UTC datetime to business local time with error handling
   * @param utcDateTime - The UTC datetime
   * @param businessId - The business ID
   * @param context - Error context for logging
   * @returns Local datetime in business timezone
   */
  async convertToBusinessTime(
    utcDateTime: Date,
    businessId: string,
    context?: Partial<TimeZoneErrorContext>,
  ): Promise<Date> {
    const errorContext: TimeZoneErrorContext = {
      operation: 'convertToBusinessTime',
      businessId,
      dateTime: utcDateTime,
      ...context,
    };

    const conversionOperation = async () => {
      const businessTimeZone = await this.getBusinessTimeZone(
        businessId,
        errorContext,
      );
      return this.convertFromUTC(utcDateTime, businessTimeZone);
    };

    const result = await this.errorHandler.handleConversionError(
      conversionOperation,
      errorContext,
    );

    if (result.success) {
      if (result.warnings?.length) {
        this.logger.warn(`Business time conversion completed with warnings`, {
          ...errorContext,
          warnings: result.warnings,
        });
      }
      return result.result!;
    } else {
      this.logger.error(`Failed to convert to business time`, {
        ...errorContext,
        error: result.error?.message,
      });

      // Return original UTC time as fallback
      return utcDateTime;
    }
  }

  /**
   * Convert business local time to UTC with error handling
   * @param localDateTime - The local datetime in business timezone
   * @param businessId - The business ID
   * @param context - Error context for logging
   * @returns UTC datetime
   */
  async convertFromBusinessTime(
    localDateTime: Date,
    businessId: string,
    context?: Partial<TimeZoneErrorContext>,
  ): Promise<Date> {
    const errorContext: TimeZoneErrorContext = {
      operation: 'convertFromBusinessTime',
      businessId,
      dateTime: localDateTime,
      ...context,
    };

    const conversionOperation = async () => {
      const businessTimeZone = await this.getBusinessTimeZone(
        businessId,
        errorContext,
      );
      return this.convertToUTC(localDateTime, businessTimeZone);
    };

    const result = await this.errorHandler.handleConversionError(
      conversionOperation,
      errorContext,
    );

    if (result.success) {
      if (result.warnings?.length) {
        this.logger.warn(
          `Business time to UTC conversion completed with warnings`,
          {
            ...errorContext,
            warnings: result.warnings,
          },
        );
      }
      return result.result!;
    } else {
      this.logger.error(`Failed to convert from business time`, {
        ...errorContext,
        error: result.error?.message,
      });

      // Return original time as fallback (assuming it's already UTC)
      return localDateTime;
    }
  }

  /**
   * Get user timezone preference with enhanced error handling
   * @param userId - The user ID (optional)
   * @param fallbackTimeZone - Fallback timezone if user timezone not found
   * @param context - Error context for logging
   * @returns User timezone string
   */
  async getUserTimeZone(
    userId?: string,
    fallbackTimeZone?: string,
    context?: Partial<TimeZoneErrorContext>,
  ): Promise<string> {
    const errorContext: TimeZoneErrorContext = {
      operation: 'getUserTimeZone',
      userId,
      ...context,
    };

    if (!userId) {
      const timeZone = fallbackTimeZone || 'UTC';

      // Validate fallback timezone
      const validationResult = this.errorHandler.validateTimeZoneWithContext(
        timeZone,
        errorContext,
      );
      if (!validationResult.success) {
        this.logger.warn(
          `Invalid fallback timezone: ${timeZone}`,
          errorContext,
        );
        return 'UTC';
      }

      return timeZone;
    }

    try {
      const user = await this.userRepository.findOne({
        where: { id: userId },
        select: ['timeZone'],
      });

      const userTimeZone = user?.timeZone || fallbackTimeZone || 'UTC';

      // Validate the user's stored timezone
      const validationResult = this.errorHandler.validateTimeZoneWithContext(
        userTimeZone,
        errorContext,
      );

      if (!validationResult.success) {
        this.logger.warn(`Invalid user timezone detected: ${userTimeZone}`, {
          ...errorContext,
          originalTimeZone: userTimeZone,
        });

        const fallbackResult = this.errorHandler.handleInvalidTimeZone(
          userTimeZone,
          errorContext,
          fallbackTimeZone || 'UTC',
        );

        if (fallbackResult.success) {
          this.logger.warn(
            `Using fallback timezone for user ${userId}: ${fallbackResult.result}`,
            {
              ...errorContext,
              originalTimeZone: userTimeZone,
              fallbackTimeZone: fallbackResult.result,
              warnings: fallbackResult.warnings,
            },
          );

          return fallbackResult.result!;
        }
      }

      return userTimeZone;
    } catch (error) {
      this.logger.error(`Failed to get user timezone for ${userId}`, {
        ...errorContext,
        error: error.message,
      });

      // Return fallback or UTC for database errors
      return fallbackTimeZone || 'UTC';
    }
  }

  /**
   * Convert UTC datetime to user local time with error handling
   * @param utcDateTime - The UTC datetime
   * @param userId - The user ID (optional)
   * @param fallbackTimeZone - Fallback timezone if user timezone not found
   * @param context - Error context for logging
   * @returns Local datetime in user timezone
   */
  async convertToUserTime(
    utcDateTime: Date,
    userId?: string,
    fallbackTimeZone?: string,
    context?: Partial<TimeZoneErrorContext>,
  ): Promise<Date> {
    const errorContext: TimeZoneErrorContext = {
      operation: 'convertToUserTime',
      userId,
      dateTime: utcDateTime,
      ...context,
    };

    const conversionOperation = async () => {
      const userTimeZone = await this.getUserTimeZone(
        userId,
        fallbackTimeZone,
        errorContext,
      );
      return this.convertFromUTC(utcDateTime, userTimeZone);
    };

    const result = await this.errorHandler.handleConversionError(
      conversionOperation,
      errorContext,
    );

    if (result.success) {
      if (result.warnings?.length) {
        this.logger.warn(`User time conversion completed with warnings`, {
          ...errorContext,
          warnings: result.warnings,
        });
      }
      return result.result!;
    } else {
      this.logger.error(`Failed to convert to user time`, {
        ...errorContext,
        error: result.error?.message,
      });

      // Return original UTC time as fallback
      return utcDateTime;
    }
  }

  /**
   * Create user-friendly error message for API responses
   * @param error - The error to convert
   * @param context - Error context
   * @returns User-friendly error message
   */
  createUserFriendlyErrorMessage(
    error: Error,
    context?: Partial<TimeZoneErrorContext>,
  ): string {
    const errorContext: TimeZoneErrorContext = {
      operation: 'createUserFriendlyErrorMessage',
      ...context,
    };

    return this.errorHandler.createUserFriendlyMessage(error, errorContext);
  }

  /**
   * Validate timezone with comprehensive error handling and caching
   * @param timeZone - Timezone to validate
   * @param context - Error context
   * @returns Validation result with fallback information
   */
  validateTimeZoneWithFallback(
    timeZone: string,
    context?: Partial<TimeZoneErrorContext>,
  ) {
    const errorContext: TimeZoneErrorContext = {
      operation: 'validateTimeZoneWithFallback',
      originalTimeZone: timeZone,
      ...context,
    };

    return this.errorHandler.validateTimeZoneWithContext(
      timeZone,
      errorContext,
    );
  }

  /**
   * Override core service convertToUTC with caching
   */
  convertToUTC(dateTime: Date, fromTimeZone: string): Date {
    // Check cache first
    const cachedResult = this.cacheService.getCachedConversion(
      dateTime,
      fromTimeZone,
      'UTC',
    );
    if (cachedResult) {
      this.logger.debug(
        `Timezone conversion cache hit: ${fromTimeZone} -> UTC`,
      );
      return cachedResult;
    }

    // Perform conversion using parent method
    const result = super.convertToUTC(dateTime, fromTimeZone);

    // Cache the result
    this.cacheService.setCachedConversion(
      dateTime,
      fromTimeZone,
      'UTC',
      result,
    );
    this.logger.debug(`Cached timezone conversion: ${fromTimeZone} -> UTC`);

    return result;
  }

  /**
   * Override core service convertFromUTC with caching
   */
  convertFromUTC(utcDateTime: Date, toTimeZone: string): Date {
    // Check cache first
    const cachedResult = this.cacheService.getCachedConversion(
      utcDateTime,
      'UTC',
      toTimeZone,
    );
    if (cachedResult) {
      this.logger.debug(`Timezone conversion cache hit: UTC -> ${toTimeZone}`);
      return cachedResult;
    }

    // Perform conversion using parent method
    const result = super.convertFromUTC(utcDateTime, toTimeZone);

    // Cache the result
    this.cacheService.setCachedConversion(
      utcDateTime,
      'UTC',
      toTimeZone,
      result,
    );
    this.logger.debug(`Cached timezone conversion: UTC -> ${toTimeZone}`);

    return result;
  }

  /**
   * Override core service validateTimeZone with caching
   */
  validateTimeZone(timeZone: string): boolean {
    // Check cache first
    const cachedResult = this.cacheService.getCachedValidation(timeZone);
    if (cachedResult !== null) {
      this.logger.debug(`Timezone validation cache hit for: ${timeZone}`);
      return cachedResult;
    }

    try {
      // Perform validation using parent method
      const result = super.validateTimeZone(timeZone);

      // Cache the result
      this.cacheService.setCachedValidation(timeZone, result);
      this.logger.debug(
        `Cached timezone validation for: ${timeZone} = ${result}`,
      );

      return result;
    } catch (error) {
      // Cache negative result
      this.cacheService.setCachedValidation(timeZone, false);
      this.logger.debug(
        `Cached timezone validation for: ${timeZone} = false (error)`,
      );
      throw error;
    }
  }

  /**
   * Invalidate business timezone cache (useful when business timezone is updated)
   */
  invalidateBusinessTimeZoneCache(businessId: string): void {
    this.cacheService.invalidateBusinessTimeZone(businessId);
  }

  /**
   * Get cache statistics for monitoring
   */
  getCacheStats() {
    return this.cacheService.getCacheStats();
  }

  /**
   * Clear all timezone caches
   */
  clearCaches(): void {
    this.cacheService.clearAllCaches();
  }
}
