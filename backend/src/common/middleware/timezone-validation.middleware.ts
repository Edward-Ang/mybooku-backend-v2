import {
  Injectable,
  NestMiddleware,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TimeZoneService } from '../services/timezone.service';
import { TimeZoneErrorContext } from '../services/timezone-error-handler.service';

interface ExtendedRequest extends Request {
  timeZoneContext?: {
    originalTimeZone?: string;
    validatedTimeZone?: string;
    fallbackUsed?: boolean;
    warnings?: string[];
  };
}

@Injectable()
export class TimeZoneValidationMiddleware implements NestMiddleware {
  private readonly logger = new Logger(TimeZoneValidationMiddleware.name);

  constructor(private readonly timeZoneService: TimeZoneService) {}

  use(req: ExtendedRequest, _res: Response, next: NextFunction) {
    const context: TimeZoneErrorContext = {
      operation: 'middleware-validation',
      requestId: req.headers['x-request-id'] as string,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip || req.socket?.remoteAddress,
    };

    // Initialize timezone context on request
    req.timeZoneContext = {};

    // Validate timezone in query parameters
    const queryTimeZone = req.query.userTimeZone as string;
    if (queryTimeZone) {
      const validationResult = this.validateTimeZoneParameter(
        queryTimeZone,
        'query parameter',
        context,
      );

      if (!validationResult.isValid) {
        if (validationResult.shouldReject) {
          throw new BadRequestException(validationResult.errorMessage);
        } else {
          // Use fallback and add warning
          req.query.userTimeZone = validationResult.fallbackTimeZone;
          req.timeZoneContext.originalTimeZone = queryTimeZone;
          req.timeZoneContext.validatedTimeZone =
            validationResult.fallbackTimeZone;
          req.timeZoneContext.fallbackUsed = true;
          req.timeZoneContext.warnings = validationResult.warnings;
        }
      }
    }

    // Validate timezone in request body for POST/PUT requests
    if (req.body && req.body.userTimeZone) {
      const bodyTimeZone = req.body.userTimeZone as string;
      const validationResult = this.validateTimeZoneParameter(
        bodyTimeZone,
        'request body',
        context,
      );

      if (!validationResult.isValid) {
        if (validationResult.shouldReject) {
          throw new BadRequestException(validationResult.errorMessage);
        } else {
          // Use fallback and add warning
          req.body.userTimeZone = validationResult.fallbackTimeZone;
          req.timeZoneContext.originalTimeZone = bodyTimeZone;
          req.timeZoneContext.validatedTimeZone =
            validationResult.fallbackTimeZone;
          req.timeZoneContext.fallbackUsed = true;
          req.timeZoneContext.warnings = validationResult.warnings;
        }
      }
    }

    // Log warnings if fallback was used
    if (req.timeZoneContext.fallbackUsed) {
      this.logger.warn('Timezone fallback used in request', {
        ...context,
        originalTimeZone: req.timeZoneContext.originalTimeZone,
        fallbackTimeZone: req.timeZoneContext.validatedTimeZone,
        warnings: req.timeZoneContext.warnings,
        url: req.url,
        method: req.method,
      });
    }

    next();
  }

  private validateTimeZoneParameter(
    timeZone: string,
    source: string,
    context: TimeZoneErrorContext,
  ): {
    isValid: boolean;
    shouldReject: boolean;
    errorMessage?: string;
    fallbackTimeZone?: string;
    warnings?: string[];
  } {
    if (!timeZone || timeZone.trim() === '') {
      return {
        isValid: false,
        shouldReject: true,
        errorMessage: `Empty timezone provided in ${source}. Please provide a valid timezone (e.g., 'America/New_York', 'Europe/London', 'UTC').`,
      };
    }

    // Validate using the enhanced service
    const validationResult = this.timeZoneService.validateTimeZoneWithFallback(
      timeZone,
      {
        ...context,
        originalTimeZone: timeZone,
      },
    );

    if (validationResult.success) {
      return { isValid: true, shouldReject: false };
    }

    // Check if we can use a fallback
    const fallbackResult = this.timeZoneService[
      'errorHandler'
    ].handleInvalidTimeZone(timeZone, context, 'UTC');

    if (fallbackResult.success) {
      // Use fallback with warning
      return {
        isValid: false,
        shouldReject: false,
        fallbackTimeZone: fallbackResult.result,
        warnings: [
          `Invalid timezone '${timeZone}' in ${source}. Using fallback '${fallbackResult.result}'.`,
          ...(fallbackResult.warnings || []),
        ],
      };
    }

    // Reject if no fallback is possible
    return {
      isValid: false,
      shouldReject: true,
      errorMessage: this.createDetailedErrorMessage(timeZone, source),
    };
  }

  private createDetailedErrorMessage(timeZone: string, source: string): string {
    const supportedExamples = [
      'America/New_York',
      'Europe/London',
      'Asia/Tokyo',
      'Australia/Sydney',
      'UTC',
    ];

    return [
      `Invalid timezone '${timeZone}' provided in ${source}.`,
      `Please use a valid IANA timezone identifier.`,
      `Examples: ${supportedExamples.join(', ')}.`,
      `You can also use 'UTC' as a safe default.`,
    ].join(' ');
  }
}
