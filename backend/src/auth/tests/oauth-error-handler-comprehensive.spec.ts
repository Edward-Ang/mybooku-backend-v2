import { Test, TestingModule } from '@nestjs/testing';
import { HttpException, HttpStatus } from '@nestjs/common';
import {
  OAuthErrorHandlerService,
  OAuthError,
} from '../oauth-error-handler.service';

describe('OAuthErrorHandlerService - Comprehensive Error Handling', () => {
  let service: OAuthErrorHandlerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [OAuthErrorHandlerService],
    }).compile();

    service = module.get<OAuthErrorHandlerService>(OAuthErrorHandlerService);
  });

  describe('Network Error Scenarios', () => {
    it('should handle connection refused with proper retry information', () => {
      const error = { code: 'ECONNREFUSED', message: 'Connection refused' };

      expect(() =>
        service.handleNetworkError(error, 'Google Token Validation'),
      ).toThrow(HttpException);

      try {
        service.handleNetworkError(error, 'Google Token Validation');
      } catch (exception) {
        const response = exception.getResponse();
        expect(response).toMatchObject({
          error: 'NETWORK_CONNECTION_ERROR',
          message: 'Unable to connect to authentication service',
          canRetry: true,
          retryAfter: 30,
        });
        expect(response.details.networkError).toBe('ECONNREFUSED');
      }
    });

    it('should handle DNS resolution errors', () => {
      const error = { code: 'ENOTFOUND', message: 'DNS lookup failed' };

      expect(() => service.handleNetworkError(error, 'Google API')).toThrow(
        HttpException,
      );

      try {
        service.handleNetworkError(error, 'Google API');
      } catch (exception) {
        expect(exception.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
        expect(exception.getResponse().error).toBe('NETWORK_CONNECTION_ERROR');
      }
    });

    it('should handle timeout with appropriate retry delay', () => {
      const error = { code: 'ETIMEDOUT', message: 'Request timeout' };

      expect(() => service.handleNetworkError(error, 'Token Exchange')).toThrow(
        HttpException,
      );

      try {
        service.handleNetworkError(error, 'Token Exchange');
      } catch (exception) {
        const response = exception.getResponse();
        expect(response).toMatchObject({
          error: 'NETWORK_TIMEOUT_ERROR',
          retryAfter: 10,
          canRetry: true,
        });
      }
    });
  });

  describe('Account Conflict Scenarios', () => {
    it('should handle signup with existing email properly', () => {
      expect(() =>
        service.handleAccountConflictError('user@example.com', 'signup'),
      ).toThrow(HttpException);

      try {
        service.handleAccountConflictError('user@example.com', 'signup');
      } catch (exception) {
        const response = exception.getResponse();
        expect(response).toMatchObject({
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

    it('should handle login with non-existent account', () => {
      expect(() =>
        service.handleAccountConflictError('newuser@example.com', 'login'),
      ).toThrow(HttpException);

      try {
        service.handleAccountConflictError('newuser@example.com', 'login');
      } catch (exception) {
        const response = exception.getResponse();
        expect(response).toMatchObject({
          error: 'ACCOUNT_CONFLICT',
          message: 'No account found with this Google account',
          details: {
            mode: 'login',
            suggestedAction: 'signup',
          },
        });
      }
    });
  });

  describe('Token Validation Scenarios', () => {
    it('should handle various token expiration messages', () => {
      const expirationMessages = [
        'Token used too late, exp claim is in the past',
        'jwt expired',
        'Token has expired',
      ];

      expirationMessages.forEach((message) => {
        const error = { message };

        expect(() =>
          service.handleTokenValidationError(error, 'access'),
        ).toThrow(HttpException);

        try {
          service.handleTokenValidationError(error, 'access');
        } catch (exception) {
          expect(exception.getResponse().error).toBe('TOKEN_EXPIRED');
          expect(exception.getResponse().details.requiresReauth).toBe(true);
        }
      });
    });

    it('should handle token not yet valid with retry capability', () => {
      const error = {
        message: 'Token used too early, nbf claim is in the future',
      };

      expect(() => service.handleTokenValidationError(error, 'id')).toThrow(
        HttpException,
      );

      try {
        service.handleTokenValidationError(error, 'id');
      } catch (exception) {
        const response = exception.getResponse();
        expect(response).toMatchObject({
          error: 'TOKEN_NOT_YET_VALID',
          details: {
            canRetry: true,
            retryAfter: 5,
          },
        });
      }
    });

    it('should handle invalid signature errors', () => {
      const error = { message: 'Invalid signature' };

      expect(() =>
        service.handleTokenValidationError(error, 'refresh'),
      ).toThrow(HttpException);

      try {
        service.handleTokenValidationError(error, 'refresh');
      } catch (exception) {
        const response = exception.getResponse();
        expect(response).toMatchObject({
          error: 'TOKEN_INVALID_SIGNATURE',
          details: {
            tokenType: 'refresh',
            requiresReauth: true,
          },
        });
      }
    });
  });

  describe('Profile Validation Scenarios', () => {
    it('should handle missing email field', () => {
      const profile = { id: '123', name: 'John Doe' };
      const requiredFields = ['id', 'email', 'name'];

      expect(() =>
        service.handleProfileValidationError(profile, requiredFields),
      ).toThrow(HttpException);

      try {
        service.handleProfileValidationError(profile, requiredFields);
      } catch (exception) {
        const response = exception.getResponse();
        expect(response).toMatchObject({
          error: 'PROFILE_VALIDATION_FAILED',
          details: {
            missingFields: ['email'],
            requiresManualSignup: true,
          },
        });
      }
    });

    it('should handle multiple missing fields', () => {
      const profile = { id: '123' };
      const requiredFields = ['id', 'email', 'name', 'picture'];

      expect(() =>
        service.handleProfileValidationError(profile, requiredFields),
      ).toThrow(HttpException);

      try {
        service.handleProfileValidationError(profile, requiredFields);
      } catch (exception) {
        const response = exception.getResponse();
        expect(response.details.missingFields).toEqual([
          'email',
          'name',
          'picture',
        ]);
      }
    });

    it('should handle completely empty profile', () => {
      const profile = {};
      const requiredFields = ['id', 'email', 'name'];

      expect(() =>
        service.handleProfileValidationError(profile, requiredFields),
      ).toThrow(HttpException);

      try {
        service.handleProfileValidationError(profile, requiredFields);
      } catch (exception) {
        const response = exception.getResponse();
        expect(response.details.missingFields).toEqual(['id', 'email', 'name']);
        expect(response.details.availableFields).toEqual([]);
      }
    });
  });

  describe('Error Recovery Analysis', () => {
    it('should correctly identify recoverable vs non-recoverable errors', () => {
      const recoverableErrors = [
        'RATE_LIMIT_EXCEEDED',
        'NETWORK_ERROR',
        'NETWORK_CONNECTION_ERROR',
        'NETWORK_TIMEOUT_ERROR',
        'TOKEN_NOT_YET_VALID',
      ];

      const nonRecoverableErrors = [
        'ACCOUNT_CONFLICT',
        'TOKEN_EXPIRED',
        'TOKEN_INVALID_SIGNATURE',
        'PROFILE_VALIDATION_FAILED',
        'CSRF_TOKEN_MISMATCH',
      ];

      recoverableErrors.forEach((code) => {
        const error: OAuthError = {
          code,
          message: 'Test error',
          statusCode: HttpStatus.BAD_REQUEST,
          timestamp: new Date(),
        };
        expect(service.isRecoverableError(error)).toBe(true);
      });

      nonRecoverableErrors.forEach((code) => {
        const error: OAuthError = {
          code,
          message: 'Test error',
          statusCode: HttpStatus.BAD_REQUEST,
          timestamp: new Date(),
        };
        expect(service.isRecoverableError(error)).toBe(false);
      });
    });

    it('should provide appropriate retry delays', () => {
      const delayTests = [
        {
          code: 'RATE_LIMIT_EXCEEDED',
          expectedMin: 60,
          details: { retryAfter: 120 },
        },
        { code: 'NETWORK_CONNECTION_ERROR', expectedMin: 30 },
        { code: 'NETWORK_TIMEOUT_ERROR', expectedMin: 10 },
        { code: 'TOKEN_NOT_YET_VALID', expectedMin: 5 },
      ];

      delayTests.forEach(({ code, expectedMin, details }) => {
        const error: OAuthError = {
          code,
          message: 'Test error',
          statusCode: HttpStatus.BAD_REQUEST,
          timestamp: new Date(),
          details,
        };

        const delay = service.getRetryDelay(error);
        expect(delay).toBeGreaterThanOrEqual(expectedMin);
      });
    });

    it('should suggest appropriate alternative auth methods', () => {
      const alternativeAuthTests = [
        { code: 'ACCOUNT_CONFLICT', expected: 'email_password' },
        { code: 'PROFILE_VALIDATION_FAILED', expected: 'email_password' },
        { code: 'GOOGLE_OAUTH_ERROR', expected: 'email_password' },
        { code: 'RATE_LIMIT_EXCEEDED', expected: 'email_password' },
        { code: 'NETWORK_ERROR', expected: null },
        { code: 'TOKEN_NOT_YET_VALID', expected: null },
      ];

      alternativeAuthTests.forEach(({ code, expected }) => {
        const error: OAuthError = {
          code,
          message: 'Test error',
          statusCode: HttpStatus.BAD_REQUEST,
          timestamp: new Date(),
        };

        expect(service.getAlternativeAuthMethod(error)).toBe(expected);
      });
    });
  });

  describe('Comprehensive Error Response Creation', () => {
    it('should create complete error response with all fields', () => {
      const error: OAuthError = {
        code: 'NETWORK_CONNECTION_ERROR',
        message: 'Unable to connect to authentication service',
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        timestamp: new Date(),
        details: {
          networkError: 'ECONNREFUSED',
          canRetry: true,
          retryAfter: 30,
        },
      };

      const response = service.createErrorResponse(error);

      expect(response).toMatchObject({
        error: 'NETWORK_CONNECTION_ERROR',
        message: 'Unable to connect to authentication service',
        canRetry: true,
        retryAfter: 30,
        suggestedAction: 'Please check your internet connection and try again',
        details: {
          networkError: 'ECONNREFUSED',
          canRetry: true,
          retryAfter: 30,
        },
      });
      expect(response.alternativeAuth).toBeUndefined();
    });

    it('should create error response with alternative auth suggestion', () => {
      const error: OAuthError = {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many OAuth requests',
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        timestamp: new Date(),
        details: { retryAfter: 120 },
      };

      const response = service.createErrorResponse(error);

      expect(response).toMatchObject({
        error: 'RATE_LIMIT_EXCEEDED',
        canRetry: true,
        retryAfter: 120,
        alternativeAuth: 'email_password',
        suggestedAction: 'Please wait a few minutes before trying again',
      });
    });

    it('should create error response for non-recoverable errors', () => {
      const error: OAuthError = {
        code: 'PROFILE_VALIDATION_FAILED',
        message: 'Google profile is missing required information',
        statusCode: HttpStatus.BAD_REQUEST,
        timestamp: new Date(),
        details: {
          missingFields: ['email'],
          requiresManualSignup: true,
        },
      };

      const response = service.createErrorResponse(error);

      expect(response).toMatchObject({
        error: 'PROFILE_VALIDATION_FAILED',
        canRetry: false,
        alternativeAuth: 'email_password',
        suggestedAction:
          'Please ensure your Google account has all required information or sign up manually',
      });
      expect(response.retryAfter).toBeUndefined();
    });
  });

  describe('Context-Aware Error Handling', () => {
    it('should include context information in error responses', () => {
      const error = { code: 'ECONNREFUSED', message: 'Connection refused' };

      expect(() =>
        service.handleNetworkError(error, 'Google OAuth Token Exchange'),
      ).toThrow(HttpException);

      try {
        service.handleNetworkError(error, 'Google OAuth Token Exchange');
      } catch (exception) {
        const response = exception.getResponse();
        expect(response.details).toMatchObject({
          networkError: 'ECONNREFUSED',
          canRetry: true,
        });
      }
    });

    it('should handle errors without context gracefully', () => {
      const error = { code: 'ETIMEDOUT', message: 'Request timeout' };

      expect(() => service.handleNetworkError(error)).toThrow(HttpException);

      try {
        service.handleNetworkError(error);
      } catch (exception) {
        expect(exception.getResponse().error).toBe('NETWORK_TIMEOUT_ERROR');
      }
    });
  });
});
