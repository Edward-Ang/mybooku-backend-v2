import { 
  TimeZoneErrorHandler, 
  TimeZoneError, 
  timeZoneErrorHandler,
  useTimeZoneErrorHandler 
} from '../timezone-error-handler';
import { renderHook } from '@testing-library/react';

// Mock console methods to avoid noise in tests
const originalConsoleError = console.error;
const originalConsoleLog = console.log;

beforeEach(() => {
  console.error = jest.fn();
  console.log = jest.fn();
});

afterEach(() => {
  console.error = originalConsoleError;
  console.log = originalConsoleLog;
});

describe('TimeZoneError', () => {
  it('should create error with context and user-friendly message', () => {
    const context = {
      operation: 'test',
      component: 'test-component',
    };

    const error = new TimeZoneError('Invalid timezone: Test/Invalid', context);

    expect(error.name).toBe('TimeZoneError');
    expect(error.message).toBe('Invalid timezone: Test/Invalid');
    expect(error.context).toEqual(context);
    expect(error.userFriendlyMessage).toContain('not supported');
  });

  it('should create custom user-friendly message when provided', () => {
    const context = { operation: 'test' };
    const customMessage = 'Custom error message';

    const error = new TimeZoneError('Technical error', context, customMessage);

    expect(error.userFriendlyMessage).toBe(customMessage);
  });

  it('should generate appropriate user-friendly messages for different error types', () => {
    const context = { operation: 'test' };

    const dstError = new TimeZoneError('DST transition error', context);
    expect(dstError.userFriendlyMessage).toContain('daylight saving');

    const conversionError = new TimeZoneError('Conversion failed', context);
    expect(conversionError.userFriendlyMessage).toContain('convert between timezones');

    const genericError = new TimeZoneError('Some other error', context);
    expect(genericError.userFriendlyMessage).toContain('unexpected error');
  });
});

describe('TimeZoneErrorHandler', () => {
  let handler: TimeZoneErrorHandler;

  beforeEach(() => {
    handler = new TimeZoneErrorHandler();
  });

  describe('handleInvalidTimeZone', () => {
    const context = {
      operation: 'test',
      component: 'test-component',
    };

    it('should use provided fallback timezone', () => {
      const result = handler.handleInvalidTimeZone('Invalid/Timezone', context, 'America/New_York');

      expect(result.success).toBe(true);
      expect(result.result).toBe('America/New_York');
      expect(result.fallbackUsed).toBe('America/New_York');
      expect(result.warnings).toContain("Invalid timezone 'Invalid/Timezone' replaced with 'America/New_York'");
    });

    it('should use browser detected timezone when available', () => {
      // Mock Intl.DateTimeFormat to return a specific timezone
      const mockResolvedOptions = jest.fn().mockReturnValue({
        timeZone: 'Europe/London'
      });
      
      Object.defineProperty(Intl, 'DateTimeFormat', {
        value: jest.fn().mockImplementation(() => ({
          resolvedOptions: mockResolvedOptions
        })),
        writable: true
      });

      const result = handler.handleInvalidTimeZone('Invalid/Timezone', context);

      expect(result.success).toBe(true);
      expect(result.result).toBe('Europe/London');
      expect(result.fallbackUsed).toBe('Europe/London');
    });

    it('should use system fallback when browser detection fails', () => {
      // Mock Intl.DateTimeFormat to throw an error
      Object.defineProperty(Intl, 'DateTimeFormat', {
        value: jest.fn().mockImplementation(() => {
          throw new Error('Browser detection failed');
        }),
        writable: true
      });

      const result = handler.handleInvalidTimeZone('Invalid/Timezone', context);

      expect(result.success).toBe(true);
      expect(result.result).toBe('UTC');
      expect(result.fallbackUsed).toBe('UTC');
    });
  });

  describe('handleConversionError', () => {
    const context = {
      operation: 'test',
      originalTimeZone: 'America/New_York',
      targetTimeZone: 'Europe/London',
    };

    it('should succeed on first attempt', async () => {
      const operation = jest.fn().mockResolvedValue('success');

      const result = await handler.handleConversionError(operation, context);

      expect(result.success).toBe(true);
      expect(result.result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should retry on failure and eventually succeed', async () => {
      const operation = jest.fn()
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue('success');

      const result = await handler.handleConversionError(operation, context);

      expect(result.success).toBe(true);
      expect(result.result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(2);
    });

    it('should fail after max retry attempts', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Persistent error'));

      const result = await handler.handleConversionError(operation, context);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(Error);
      expect(result.warnings).toContain('Failed to perform timezone operation after 4 attempts');
    });

    it('should handle timezone-specific errors with fallback', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Invalid timezone'));

      const result = await handler.handleConversionError(operation, context);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(Error);
    });
  });

  describe('createUserFriendlyMessage', () => {
    const context = { operation: 'test' };

    it('should create friendly message for timezone errors', () => {
      const error = new Error('Invalid timezone: Test/Invalid');
      const message = handler.createUserFriendlyMessage(error, context);

      expect(message).toContain('not supported');
      expect(message).toContain('valid timezone');
    });

    it('should create friendly message for DST errors', () => {
      const error = new Error('DST transition detected');
      const message = handler.createUserFriendlyMessage(error, context);

      expect(message).toContain('daylight saving time');
    });

    it('should create friendly message for conversion errors', () => {
      const error = new Error('Failed to convert timezone');
      const message = handler.createUserFriendlyMessage(error, context);

      expect(message).toContain('Unable to process');
      expect(message).toContain('timezone information');
    });

    it('should create friendly message for network errors', () => {
      const error = new Error('Network connection failed');
      const message = handler.createUserFriendlyMessage(error, context);

      expect(message).toContain('Network error');
      expect(message).toContain('connection');
    });

    it('should create generic message for unknown errors', () => {
      const error = new Error('Some unknown error');
      const message = handler.createUserFriendlyMessage(error, context);

      expect(message).toContain('unexpected error');
    });
  });

  describe('validateTimeZoneWithContext', () => {
    const context = { operation: 'test' };

    it('should validate correct timezone', () => {
      const result = handler.validateTimeZoneWithContext('America/New_York', context);

      expect(result.success).toBe(true);
      expect(result.result).toBe(true);
    });

    it('should fail for invalid timezone', () => {
      const result = handler.validateTimeZoneWithContext('Invalid/Timezone', context);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(TimeZoneError);
    });

    it('should fail for empty timezone', () => {
      const result = handler.validateTimeZoneWithContext('', context);

      expect(result.success).toBe(false);
      expect(result.error).toBeInstanceOf(TimeZoneError);
    });
  });

  describe('handleApiError', () => {
    const context = { operation: 'api-call' };

    it('should handle API error with response data', () => {
      const apiError = {
        response: {
          data: {
            message: 'Invalid timezone provided'
          },
          status: 400
        }
      };

      const result = handler.handleApiError(apiError, context);

      expect(result).toBeInstanceOf(TimeZoneError);
      expect(result.message).toBe('Invalid timezone provided');
      expect(result.userFriendlyMessage).toContain('timezone information is invalid');
    });

    it('should handle network errors', () => {
      const networkError = {
        code: 'NETWORK_ERROR',
        message: 'Network Error'
      };

      const result = handler.handleApiError(networkError, context);

      expect(result).toBeInstanceOf(TimeZoneError);
      expect(result.userFriendlyMessage).toContain('Network connection error');
    });

    it('should handle server errors', () => {
      const serverError = {
        response: {
          status: 500
        },
        message: 'Internal Server Error'
      };

      const result = handler.handleApiError(serverError, context);

      expect(result).toBeInstanceOf(TimeZoneError);
      expect(result.userFriendlyMessage).toContain('Server error occurred');
    });
  });

  describe('getErrorReport', () => {
    const context = {
      operation: 'test',
      component: 'test-component',
    };

    it('should generate comprehensive error report', () => {
      const error = new Error('Test error');
      const report = handler.getErrorReport(error, context);

      expect(report).toHaveProperty('timestamp');
      expect(report).toHaveProperty('errorType', 'Error');
      expect(report).toHaveProperty('message', 'Test error');
      expect(report).toHaveProperty('context', context);
      expect(report).toHaveProperty('stack');
      expect(report).toHaveProperty('browserInfo');
      expect(report.browserInfo).toHaveProperty('userAgent');
      expect(report.browserInfo).toHaveProperty('timezone');
      expect(report.browserInfo).toHaveProperty('language');
      expect(report.browserInfo).toHaveProperty('platform');
      expect(report).toHaveProperty('url');
    });
  });
});

describe('timeZoneErrorHandler singleton', () => {
  it('should be an instance of TimeZoneErrorHandler', () => {
    expect(timeZoneErrorHandler).toBeInstanceOf(TimeZoneErrorHandler);
  });

  it('should be the same instance when imported multiple times', () => {
    const { timeZoneErrorHandler: handler1 } = require('../timezone-error-handler');
    const { timeZoneErrorHandler: handler2 } = require('../timezone-error-handler');

    expect(handler1).toBe(handler2);
  });
});

describe('useTimeZoneErrorHandler hook', () => {
  it('should return error handling functions', () => {
    const { result } = renderHook(() => useTimeZoneErrorHandler());

    expect(result.current).toHaveProperty('handleError');
    expect(result.current).toHaveProperty('validateTimeZone');
    expect(result.current).toHaveProperty('handleInvalidTimeZone');
    expect(result.current).toHaveProperty('createUserFriendlyMessage');

    expect(typeof result.current.handleError).toBe('function');
    expect(typeof result.current.validateTimeZone).toBe('function');
    expect(typeof result.current.handleInvalidTimeZone).toBe('function');
    expect(typeof result.current.createUserFriendlyMessage).toBe('function');
  });

  it('should handle errors correctly', () => {
    const { result } = renderHook(() => useTimeZoneErrorHandler());
    
    const error = new Error('Invalid timezone: Test/Invalid');
    const context = { operation: 'test' };
    
    const message = result.current.handleError(error, context);
    
    expect(typeof message).toBe('string');
    expect(message).toContain('not supported');
  });

  it('should validate timezones correctly', () => {
    const { result } = renderHook(() => useTimeZoneErrorHandler());
    
    const validResult = result.current.validateTimeZone('America/New_York', { operation: 'test' });
    expect(validResult.success).toBe(true);
    
    const invalidResult = result.current.validateTimeZone('Invalid/Timezone', { operation: 'test' });
    expect(invalidResult.success).toBe(false);
  });

  it('should handle invalid timezones with fallback', () => {
    const { result } = renderHook(() => useTimeZoneErrorHandler());
    
    const fallbackResult = result.current.handleInvalidTimeZone(
      'Invalid/Timezone', 
      { operation: 'test' },
      'America/New_York'
    );
    
    expect(fallbackResult.success).toBe(true);
    expect(fallbackResult.result).toBe('America/New_York');
  });
});