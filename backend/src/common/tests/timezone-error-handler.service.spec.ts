import { Test, TestingModule } from '@nestjs/testing';
import {
  TimeZoneErrorHandlerService,
  TimeZoneErrorContext,
} from '../services/timezone-error-handler.service';
import {
  InvalidTimeZoneError,
  DSTTransitionError,
  TimeZoneConversionError,
} from '../services/timezone-core.service';

describe('TimeZoneErrorHandlerService', () => {
  let service: TimeZoneErrorHandlerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TimeZoneErrorHandlerService],
    }).compile();

    service = module.get<TimeZoneErrorHandlerService>(
      TimeZoneErrorHandlerService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('handleInvalidTimeZone', () => {
    const context: TimeZoneErrorContext = {
      operation: 'test',
      userId: 'test-user',
    };

    it('should use provided fallback timezone', () => {
      const result = service.handleInvalidTimeZone(
        'Invalid/Timezone',
        context,
        'America/New_York',
      );

      expect(result.success).toBe(true);
      expect(result.result).toBe('America/New_York');
      expect(result.fallbackUsed).toBe('America/New_York');
      expect(result.warnings).toContain(
        "Invalid timezone 'Invalid/Timezone' replaced with fallback 'America/New_York'",
      );
    });

    it('should use system fallback when provided fallback is invalid', () => {
      const result = service.handleInvalidTimeZone(
        'Invalid/Timezone',
        context,
        'Also/Invalid',
      );

      expect(result.success).toBe(true);
      expect(result.result).toBe('UTC');
      expect(result.fallbackUsed).toBe('UTC');
    });

    it('should use UTC as last resort', () => {
      const result = service.handleInvalidTimeZone('Invalid/Timezone', context);

      expect(result.success).toBe(true);
      expect(result.result).toBe('UTC');
      expect(result.fallbackUsed).toBe('UTC');
    });
  });

  describe('handleDSTTransition', () => {
    const context: TimeZoneErrorContext = {
      operation: 'test',
      businessId: 'test-business',
    };

    it('should handle spring-forward transition', () => {
      const date = new Date('2025-03-09T02:30:00'); // Non-existent time during spring forward
      const error = new DSTTransitionError(
        date,
        'America/New_York',
        'spring-forward',
      );

      const result = service.handleDSTTransition(error, context);

      expect(result.success).toBe(true);
      expect(result.result).toBeInstanceOf(Date);
      expect(result.fallbackUsed).toBe('spring-forward-adjustment');
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings![0]).toContain(
        'does not exist due to DST spring forward',
      );
    });

    it('should handle fall-back transition with earlier preference', () => {
      const date = new Date('2025-11-02T01:30:00'); // Ambiguous time during fall back
      const error = new DSTTransitionError(
        date,
        'America/New_York',
        'fall-back',
      );

      const result = service.handleDSTTransition(error, context, 'earlier');

      expect(result.success).toBe(true);
      expect(result.result).toBeInstanceOf(Date);
      expect(result.fallbackUsed).toBe('fall-back-earlier');
    });

    it('should handle fall-back transition with later preference', () => {
      const date = new Date('2025-11-02T01:30:00'); // Ambiguous time during fall back
      const error = new DSTTransitionError(
        date,
        'America/New_York',
        'fall-back',
      );

      const result = service.handleDSTTransition(error, context, 'later');

      expect(result.success).toBe(true);
      expect(result.result).toBeInstanceOf(Date);
      expect(result.fallbackUsed).toBe('fall-back-later');
    });
  });

  describe('handleConversionError', () => {
    const context: TimeZoneErrorContext = {
      operation: 'test',
      originalTimeZone: 'America/New_York',
      targetTimeZone: 'Europe/London',
    };

    it('should succeed on first attempt', async () => {
      const operation = jest.fn().mockResolvedValue('success');

      const result = await service.handleConversionError(operation, context);

      expect(result.success).toBe(true);
      expect(result.result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and eventually succeed', async () => {
      const operation = jest
        .fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue('success');

      const result = await service.handleConversionError(operation, context);

      expect(result.success).toBe(true);
      expect(result.result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should handle InvalidTimeZoneError with fallback', async () => {
      const operation = jest
        .fn()
        .mockRejectedValue(new InvalidTimeZoneError('Invalid/Timezone'));

      const result = await service.handleConversionError(operation, context);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(InvalidTimeZoneError);
    });

    it('should fail after max retry attempts', async () => {
      const operation = jest
        .fn()
        .mockRejectedValue(new Error('Persistent error'));

      // Mock the delay method to avoid waiting in tests
      jest.spyOn(service as any, 'delay').mockResolvedValue(undefined);

      const result = await service.handleConversionError(operation, context);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(Error);
      expect(result.warnings).toContain(
        'Failed to perform timezone operation after 4 attempts',
      );
    }, 10000);
  });

  describe('createUserFriendlyMessage', () => {
    const context: TimeZoneErrorContext = {
      operation: 'test',
    };

    it('should create friendly message for InvalidTimeZoneError', () => {
      const error = new InvalidTimeZoneError('Invalid/Timezone');
      const message = service.createUserFriendlyMessage(error, context);

      expect(message).toContain('not supported');
      expect(message).toContain('valid timezone');
    });

    it('should create friendly message for DSTTransitionError spring-forward', () => {
      const error = new DSTTransitionError(
        new Date(),
        'America/New_York',
        'spring-forward',
      );
      const message = service.createUserFriendlyMessage(error, context);

      expect(message).toContain('does not exist');
      expect(message).toContain('daylight saving time');
    });

    it('should create friendly message for DSTTransitionError fall-back', () => {
      const error = new DSTTransitionError(
        new Date(),
        'America/New_York',
        'fall-back',
      );
      const message = service.createUserFriendlyMessage(error, context);

      expect(message).toContain('occurs twice');
      expect(message).toContain('daylight saving time');
    });

    it('should create friendly message for TimeZoneConversionError', () => {
      const error = new TimeZoneConversionError(
        new Date(),
        'America/New_York',
        'Europe/London',
      );
      const message = service.createUserFriendlyMessage(error, context);

      expect(message).toContain('Unable to convert time');
      expect(message).toContain('between timezones');
    });

    it('should create generic message for unknown errors', () => {
      const error = new Error('Unknown error');
      const message = service.createUserFriendlyMessage(error, context);

      expect(message).toContain('unexpected error');
    });
  });

  describe('validateTimeZoneWithContext', () => {
    const context: TimeZoneErrorContext = {
      operation: 'test',
    };

    it('should validate correct timezone', () => {
      const result = service.validateTimeZoneWithContext(
        'America/New_York',
        context,
      );

      expect(result.success).toBe(true);
      expect(result.result).toBe(true);
    });

    it('should fail for invalid timezone', () => {
      const result = service.validateTimeZoneWithContext(
        'Invalid/Timezone',
        context,
      );

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(InvalidTimeZoneError);
    });

    it('should fail for empty timezone', () => {
      const result = service.validateTimeZoneWithContext('', context);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(InvalidTimeZoneError);
    });
  });

  describe('getErrorReport', () => {
    const context: TimeZoneErrorContext = {
      operation: 'test',
      userId: 'test-user',
      businessId: 'test-business',
    };

    it('should generate comprehensive error report', () => {
      const error = new InvalidTimeZoneError('Invalid/Timezone');
      const report = service.getErrorReport(error, context) as any;

      expect(report).toHaveProperty('timestamp');
      expect(report).toHaveProperty('errorType', 'InvalidTimeZoneError');
      expect(report).toHaveProperty(
        'message',
        'Invalid time zone: Invalid/Timezone',
      );
      expect(report).toHaveProperty('context', context);
      expect(report).toHaveProperty('stack');
      expect(report).toHaveProperty('systemInfo');
      expect(report.systemInfo).toHaveProperty('nodeVersion');
      expect(report.systemInfo).toHaveProperty('platform');
      expect(report.systemInfo).toHaveProperty('timezone');
    });
  });
});
