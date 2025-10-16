import { 
  OAuthErrorHandler, 
  handleOAuthError, 
  clearOAuthRetryAttempts,
  isMaxOAuthRetriesReached 
} from '../oauth-error-handler';

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    error: jest.fn(),
  },
}));

describe('OAuthErrorHandler', () => {
  let errorHandler: OAuthErrorHandler;

  beforeEach(() => {
    errorHandler = OAuthErrorHandler.getInstance();
    // Clear retry attempts before each test
    (errorHandler as any).retryAttempts.clear();
  });

  describe('handleError', () => {
    it('should handle network errors with retry options', () => {
      const error = { code: 'NETWORK_ERROR', message: 'Connection failed' };
      const context = {
        component: 'GoogleAuthButton',
        operation: 'initiate',
        timestamp: new Date(),
      };

      const recoveryOptions = errorHandler.handleError(error, context);

      expect(recoveryOptions).toMatchObject({
        canRetry: true,
        maxRetries: 5,
        suggestedAction: 'Check your internet connection and try again',
      });
      expect(recoveryOptions.retryDelay).toBeGreaterThan(0);
    });

    it('should handle rate limit errors with alternative auth', () => {
      const error = { 
        code: 'RATE_LIMIT_EXCEEDED', 
        message: 'Too many requests',
        retryAfter: 120 
      };
      const context = {
        component: 'GoogleAuthButton',
        operation: 'authenticate',
        timestamp: new Date(),
      };

      const recoveryOptions = errorHandler.handleError(error, context);

      expect(recoveryOptions).toMatchObject({
        canRetry: true,
        retryDelay: 120,
        maxRetries: 3,
        alternativeAuth: 'email_password',
        suggestedAction: 'Wait a few minutes or use email authentication',
      });
    });

    it('should handle account conflict errors without retry', () => {
      const error = { 
        code: 'ACCOUNT_CONFLICT', 
        message: 'Account already exists',
        details: { mode: 'signup' }
      };
      const context = {
        component: 'OAuthCallback',
        operation: 'process',
        timestamp: new Date(),
      };

      const recoveryOptions = errorHandler.handleError(error, context);

      expect(recoveryOptions).toMatchObject({
        canRetry: false,
        alternativeAuth: 'email_password',
        suggestedAction: 'Sign in with existing account',
      });
    });

    it('should handle access denied with retry and alternative auth', () => {
      const error = { code: 'access_denied', message: 'User denied access' };
      const context = {
        component: 'OAuthCallback',
        operation: 'process',
        timestamp: new Date(),
      };

      const recoveryOptions = errorHandler.handleError(error, context);

      expect(recoveryOptions).toMatchObject({
        canRetry: true,
        maxRetries: 2,
        alternativeAuth: 'email_password',
        suggestedAction: 'Grant permission or use email authentication',
      });
    });

    it('should handle profile validation errors', () => {
      const error = { 
        code: 'PROFILE_VALIDATION_FAILED', 
        message: 'Missing required fields' 
      };
      const context = {
        component: 'AuthService',
        operation: 'validateProfile',
        timestamp: new Date(),
      };

      const recoveryOptions = errorHandler.handleError(error, context);

      expect(recoveryOptions).toMatchObject({
        canRetry: false,
        alternativeAuth: 'email_password',
        suggestedAction: 'Complete your Google profile or sign up manually',
      });
    });
  });

  describe('calculateRetryDelay', () => {
    it('should calculate exponential backoff for network errors', () => {
      const context = {
        component: 'GoogleAuthButton',
        operation: 'initiate',
        timestamp: new Date(),
      };

      // First attempt
      const delay1 = (errorHandler as any).calculateRetryDelay('NETWORK_ERROR', context);
      expect(delay1).toBe(1000); // 1 second

      // Simulate retry attempt
      const errorKey = `${context.component}:${context.operation}:NETWORK_ERROR`;
      (errorHandler as any).retryAttempts.set(errorKey, 1);

      // Second attempt
      const delay2 = (errorHandler as any).calculateRetryDelay('NETWORK_ERROR', context);
      expect(delay2).toBe(2000); // 2 seconds

      // Third attempt
      (errorHandler as any).retryAttempts.set(errorKey, 2);
      const delay3 = (errorHandler as any).calculateRetryDelay('NETWORK_ERROR', context);
      expect(delay3).toBe(4000); // 4 seconds
    });

    it('should respect maximum delay limits', () => {
      const context = {
        component: 'GoogleAuthButton',
        operation: 'initiate',
        timestamp: new Date(),
      };

      // Simulate many retry attempts
      const errorKey = `${context.component}:${context.operation}:NETWORK_ERROR`;
      (errorHandler as any).retryAttempts.set(errorKey, 10);

      const delay = (errorHandler as any).calculateRetryDelay('NETWORK_ERROR', context);
      expect(delay).toBeLessThanOrEqual(30000); // Max 30 seconds for network errors
    });
  });

  describe('getUserFriendlyMessage', () => {
    it('should return user-friendly messages for different error codes', () => {
      const testCases = [
        { code: 'NETWORK_ERROR', expected: 'Connection problem' },
        { code: 'RATE_LIMIT_EXCEEDED', expected: 'Too many attempts' },
        { code: 'TOKEN_EXPIRED', expected: 'Session expired' },
        { code: 'ACCOUNT_CONFLICT', expected: 'Account already exists' },
        { code: 'access_denied', expected: 'Permission denied' },
        { code: 'UNKNOWN_ERROR', expected: 'Something went wrong' },
      ];

      testCases.forEach(({ code, expected }) => {
        const error = { code, message: 'Technical error message' };
        const message = (errorHandler as any).getUserFriendlyMessage(error);
        expect(message).toBe(expected);
      });
    });

    it('should fallback to error message if code not found', () => {
      const error = { code: 'CUSTOM_ERROR', message: 'Custom error message' };
      const message = (errorHandler as any).getUserFriendlyMessage(error);
      expect(message).toBe('Custom error message');
    });
  });

  describe('clearRetryAttempts', () => {
    it('should clear retry attempts for specific component and operation', () => {
      const errorKey1 = 'GoogleAuthButton:initiate:NETWORK_ERROR';
      const errorKey2 = 'GoogleAuthButton:initiate:RATE_LIMIT_EXCEEDED';
      const errorKey3 = 'OAuthCallback:process:NETWORK_ERROR';

      (errorHandler as any).retryAttempts.set(errorKey1, 3);
      (errorHandler as any).retryAttempts.set(errorKey2, 2);
      (errorHandler as any).retryAttempts.set(errorKey3, 1);

      errorHandler.clearRetryAttempts('GoogleAuthButton', 'initiate');

      expect((errorHandler as any).retryAttempts.has(errorKey1)).toBe(false);
      expect((errorHandler as any).retryAttempts.has(errorKey2)).toBe(false);
      expect((errorHandler as any).retryAttempts.has(errorKey3)).toBe(true);
    });
  });

  describe('isMaxRetriesReached', () => {
    it('should check if maximum retries reached', () => {
      const errorKey = 'GoogleAuthButton:initiate:NETWORK_ERROR';
      (errorHandler as any).retryAttempts.set(errorKey, 3);

      const maxReached = errorHandler.isMaxRetriesReached(
        'GoogleAuthButton',
        'initiate',
        'NETWORK_ERROR',
        3
      );

      expect(maxReached).toBe(true);
    });

    it('should return false if retries not reached', () => {
      const errorKey = 'GoogleAuthButton:initiate:NETWORK_ERROR';
      (errorHandler as any).retryAttempts.set(errorKey, 2);

      const maxReached = errorHandler.isMaxRetriesReached(
        'GoogleAuthButton',
        'initiate',
        'NETWORK_ERROR',
        3
      );

      expect(maxReached).toBe(false);
    });
  });

  describe('utility functions', () => {
    it('should handle OAuth error through utility function', () => {
      const error = { code: 'NETWORK_ERROR', message: 'Connection failed' };
      const context = {
        component: 'GoogleAuthButton',
        operation: 'initiate',
        timestamp: new Date(),
      };

      const recoveryOptions = handleOAuthError(error, context);

      expect(recoveryOptions.canRetry).toBe(true);
      expect(recoveryOptions.maxRetries).toBe(5);
    });

    it('should clear retry attempts through utility function', () => {
      const errorKey = 'GoogleAuthButton:initiate:NETWORK_ERROR';
      (errorHandler as any).retryAttempts.set(errorKey, 3);

      clearOAuthRetryAttempts('GoogleAuthButton', 'initiate');

      expect((errorHandler as any).retryAttempts.has(errorKey)).toBe(false);
    });

    it('should check max retries through utility function', () => {
      const errorKey = 'GoogleAuthButton:initiate:NETWORK_ERROR';
      (errorHandler as any).retryAttempts.set(errorKey, 5);

      const maxReached = isMaxOAuthRetriesReached(
        'GoogleAuthButton',
        'initiate',
        'NETWORK_ERROR',
        5
      );

      expect(maxReached).toBe(true);
    });
  });

  describe('createContext', () => {
    it('should create error context with required fields', () => {
      const context = OAuthErrorHandler.createContext('GoogleAuthButton', 'initiate');

      expect(context).toMatchObject({
        component: 'GoogleAuthButton',
        operation: 'initiate',
      });
      expect(context.timestamp).toBeInstanceOf(Date);
    });
  });
});