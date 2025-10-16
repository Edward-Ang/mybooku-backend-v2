import { Test, TestingModule } from '@nestjs/testing';
import { HttpException, HttpStatus } from '@nestjs/common';
import {
  OAuthErrorHandlerService,
  OAuthError,
} from '../oauth-error-handler.service';

describe('OAuthErrorHandlerService', () => {
  let service: OAuthErrorHandlerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [OAuthErrorHandlerService],
    }).compile();

    service = module.get<OAuthErrorHandlerService>(OAuthErrorHandlerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('handleNetworkError', () => {
    it('should handle connection refused error', () => {
      const error = { code: 'ECONNREFUSED', message: 'Connection refused' };

      expect(() => service.handleNetworkError(error, 'Test Context')).toThrow(
        HttpException,
      );

      try {
        service.handleNetworkError(error, 'Test Context');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
        expect(exception.getResponse()).toMatchObject({
          error: 'NETWORK_CONNECTION_ERROR',
          message: 'Unable to connect to authentication service',
          canRetry: true,
          retryAfter: 30,
        });
      }
    });

    it('should handle timeout error', () => {
      const error = { code: 'ETIMEDOUT', message: 'Request timeout' };

      expect(() => service.handleNetworkError(error, 'Test Context')).toThrow(
        HttpException,
      );

      try {
        service.handleNetworkError(error, 'Test Context');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.REQUEST_TIMEOUT);
        expect(exception.getResponse()).toMatchObject({
          error: 'NETWORK_TIMEOUT_ERROR',
          message: 'Authentication request timed out',
          canRetry: true,
          retryAfter: 10,
        });
      }
    });

    it('should handle generic network error', () => {
      const error = { message: 'Network error' };

      expect(() => service.handleNetworkError(error, 'Test Context')).toThrow(
        HttpException,
      );

      try {
        service.handleNetworkError(error, 'Test Context');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.BAD_GATEWAY);
        expect(exception.getResponse()).toMatchObject({
          error: 'NETWORK_ERROR',
          message: 'Network error occurred during authentication',
          canRetry: true,
          retryAfter: 15,
        });
      }
    });
  });

  describe('handleAccountConflictError', () => {
    it('should handle signup conflict', () => {
      expect(() =>
        service.handleAccountConflictError('test@example.com', 'signup'),
      ).toThrow(HttpException);

      try {
        service.handleAccountConflictError('test@example.com', 'signup');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.CONFLICT);
        expect(exception.getResponse()).toMatchObject({
          error: 'ACCOUNT_CONFLICT',
          message: 'An account with this email already exists',
          details: {
            mode: 'signup',
            suggestedAction: 'login',
            alternativeAuth: 'email_password',
          },
        });
      }
    });

    it('should handle login conflict', () => {
      expect(() =>
        service.handleAccountConflictError('test@example.com', 'login'),
      ).toThrow(HttpException);

      try {
        service.handleAccountConflictError('test@example.com', 'login');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.CONFLICT);
        expect(exception.getResponse()).toMatchObject({
          error: 'ACCOUNT_CONFLICT',
          message: 'No account found with this Google account',
          details: {
            mode: 'login',
            suggestedAction: 'signup',
            alternativeAuth: 'email_password',
          },
        });
      }
    });
  });

  describe('handleTokenValidationError', () => {
    it('should handle expired token', () => {
      const error = {
        message: 'Token used too late, exp claim is in the past',
      };

      expect(() => service.handleTokenValidationError(error, 'access')).toThrow(
        HttpException,
      );

      try {
        service.handleTokenValidationError(error, 'access');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
        expect(exception.getResponse()).toMatchObject({
          error: 'TOKEN_EXPIRED',
          message: 'Authentication token has expired',
          details: {
            tokenType: 'access',
            canRetry: false,
            requiresReauth: true,
          },
        });
      }
    });

    it('should handle invalid signature', () => {
      const error = { message: 'Invalid signature' };

      expect(() => service.handleTokenValidationError(error, 'id')).toThrow(
        HttpException,
      );

      try {
        service.handleTokenValidationError(error, 'id');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
        expect(exception.getResponse()).toMatchObject({
          error: 'TOKEN_INVALID_SIGNATURE',
          message: 'Authentication token signature is invalid',
          details: {
            tokenType: 'id',
            canRetry: false,
            requiresReauth: true,
          },
        });
      }
    });

    it('should handle token not yet valid', () => {
      const error = {
        message: 'Token used too early, nbf claim is in the future',
      };

      expect(() => service.handleTokenValidationError(error, 'access')).toThrow(
        HttpException,
      );

      try {
        service.handleTokenValidationError(error, 'access');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
        expect(exception.getResponse()).toMatchObject({
          error: 'TOKEN_NOT_YET_VALID',
          message: 'Authentication token is not yet valid',
          details: {
            tokenType: 'access',
            canRetry: true,
            retryAfter: 5,
          },
        });
      }
    });
  });

  describe('handleProfileValidationError', () => {
    it('should handle missing required fields', () => {
      const profile = { id: '123', name: 'John Doe' }; // missing email
      const requiredFields = ['id', 'email', 'name'];

      expect(() =>
        service.handleProfileValidationError(profile, requiredFields),
      ).toThrow(HttpException);

      try {
        service.handleProfileValidationError(profile, requiredFields);
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        expect(exception.getResponse()).toMatchObject({
          error: 'PROFILE_VALIDATION_FAILED',
          message: 'Google profile is missing required information',
          details: {
            missingFields: ['email'],
            availableFields: ['id', 'name'],
            canRetry: false,
            requiresManualSignup: true,
          },
        });
      }
    });
  });

  describe('isRecoverableError', () => {
    it('should identify recoverable errors', () => {
      const recoverableError: OAuthError = {
        code: 'NETWORK_ERROR',
        message: 'Network error',
        statusCode: HttpStatus.BAD_GATEWAY,
        timestamp: new Date(),
      };

      expect(service.isRecoverableError(recoverableError)).toBe(true);
    });

    it('should identify non-recoverable errors', () => {
      const nonRecoverableError: OAuthError = {
        code: 'ACCOUNT_CONFLICT',
        message: 'Account conflict',
        statusCode: HttpStatus.CONFLICT,
        timestamp: new Date(),
      };

      expect(service.isRecoverableError(nonRecoverableError)).toBe(false);
    });
  });

  describe('getRetryDelay', () => {
    it('should return appropriate retry delays', () => {
      const rateLimitError: OAuthError = {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Rate limit exceeded',
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        timestamp: new Date(),
        details: { retryAfter: 120 },
      };

      expect(service.getRetryDelay(rateLimitError)).toBe(120);

      const networkError: OAuthError = {
        code: 'NETWORK_CONNECTION_ERROR',
        message: 'Connection error',
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        timestamp: new Date(),
      };

      expect(service.getRetryDelay(networkError)).toBe(30);
    });
  });

  describe('getSuggestedAction', () => {
    it('should return appropriate suggestions for different errors', () => {
      const suggestions = [
        {
          code: 'INVALID_OAUTH_STATE',
          expected: 'Please restart the authentication process',
        },
        {
          code: 'NETWORK_CONNECTION_ERROR',
          expected: 'Please check your internet connection and try again',
        },
        {
          code: 'TOKEN_EXPIRED',
          expected: 'Your session has expired. Please sign in again',
        },
        {
          code: 'ACCOUNT_CONFLICT',
          expected: 'Please sign in with your existing account instead',
          details: { mode: 'signup' },
        },
      ];

      suggestions.forEach(({ code, expected, details }) => {
        const error: OAuthError = {
          code,
          message: 'Test error',
          statusCode: HttpStatus.BAD_REQUEST,
          timestamp: new Date(),
          details,
        };

        expect(service.getSuggestedAction(error)).toBe(expected);
      });
    });
  });

  describe('getAlternativeAuthMethod', () => {
    it('should suggest alternative auth methods', () => {
      const alternativeAuthCases = [
        'ACCOUNT_CONFLICT',
        'PROFILE_VALIDATION_FAILED',
        'GOOGLE_OAUTH_ERROR',
        'RATE_LIMIT_EXCEEDED',
      ];

      alternativeAuthCases.forEach((code) => {
        const error: OAuthError = {
          code,
          message: 'Test error',
          statusCode: HttpStatus.BAD_REQUEST,
          timestamp: new Date(),
        };

        expect(service.getAlternativeAuthMethod(error)).toBe('email_password');
      });
    });

    it('should return null for errors without alternative auth', () => {
      const error: OAuthError = {
        code: 'NETWORK_ERROR',
        message: 'Network error',
        statusCode: HttpStatus.BAD_GATEWAY,
        timestamp: new Date(),
      };

      expect(service.getAlternativeAuthMethod(error)).toBeNull();
    });
  });

  describe('createErrorResponse', () => {
    it('should create comprehensive error response', () => {
      const error: OAuthError = {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests',
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        timestamp: new Date(),
        details: { retryAfter: 60 },
      };

      const response = service.createErrorResponse(error);

      expect(response).toMatchObject({
        error: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests',
        canRetry: true,
        retryAfter: 60,
        suggestedAction: 'Please wait a few minutes before trying again',
        alternativeAuth: 'email_password',
        details: { retryAfter: 60 },
      });
    });
  });
});
