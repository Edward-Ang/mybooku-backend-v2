import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { OAuthError, OAuthErrorResponse } from './interfaces';

@Injectable()
export class OAuthErrorHandlerService {
  private readonly logger = new Logger(OAuthErrorHandlerService.name);

  /**
   * Handle OAuth-specific errors with appropriate responses
   */
  handleOAuthError(error: any, context?: string): never {
    const oauthError = this.categorizeError(error, context);

    // Log the error for monitoring
    this.logError(oauthError);

    // Throw appropriate HTTP exception
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
        timestamp: oauthError.timestamp.toISOString(),
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle Google OAuth API errors
   */
  handleGoogleOAuthError(error: any): never {
    let oauthError: OAuthError;

    if (error.response?.data) {
      // Google API error response
      const googleError = error.response.data;
      oauthError = {
        code: 'GOOGLE_OAUTH_ERROR',
        message:
          googleError.error_description ||
          googleError.error ||
          'Google OAuth failed',
        statusCode: HttpStatus.UNAUTHORIZED,
        details: {
          googleError: googleError.error,
          googleErrorDescription: googleError.error_description,
        },
        timestamp: new Date(),
        context: 'Google OAuth API',
      };
    } else if (error.message?.includes('invalid_grant')) {
      oauthError = {
        code: 'INVALID_AUTHORIZATION_CODE',
        message: 'The authorization code is invalid or has expired',
        statusCode: HttpStatus.UNAUTHORIZED,
        details: { originalError: error.message },
        timestamp: new Date(),
        context: 'Authorization Code Exchange',
      };
    } else if (error.message?.includes('invalid_client')) {
      oauthError = {
        code: 'INVALID_CLIENT_CREDENTIALS',
        message: 'Invalid OAuth client credentials',
        statusCode: HttpStatus.UNAUTHORIZED,
        details: { originalError: error.message },
        timestamp: new Date(),
        context: 'Client Authentication',
      };
    } else {
      oauthError = {
        code: 'GOOGLE_OAUTH_UNKNOWN_ERROR',
        message: 'An unknown error occurred during Google OAuth',
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        details: { originalError: error.message },
        timestamp: new Date(),
        context: 'Google OAuth',
      };
    }

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle state validation errors
   */
  handleStateValidationError(error: string, state?: string): never {
    const oauthError: OAuthError = {
      code: 'INVALID_OAUTH_STATE',
      message: `OAuth state validation failed: ${error}`,
      statusCode: HttpStatus.UNAUTHORIZED,
      details: {
        stateError: error,
        providedState: state ? 'present' : 'missing',
      },
      timestamp: new Date(),
      context: 'State Validation',
    };

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle CSRF validation errors
   */
  handleCSRFError(details?: any): never {
    const oauthError: OAuthError = {
      code: 'CSRF_TOKEN_MISMATCH',
      message: 'CSRF token validation failed',
      statusCode: HttpStatus.FORBIDDEN,
      details,
      timestamp: new Date(),
      context: 'CSRF Protection',
    };

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle rate limiting errors
   */
  handleRateLimitError(ip?: string, resetTime?: number): never {
    const oauthError: OAuthError = {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many OAuth requests. Please try again later.',
      statusCode: HttpStatus.TOO_MANY_REQUESTS,
      details: {
        ip: ip ? 'present' : 'missing',
        resetTime: resetTime ? new Date(resetTime).toISOString() : undefined,
      },
      timestamp: new Date(),
      context: 'Rate Limiting',
    };

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
        headers: resetTime
          ? { 'Retry-After': Math.ceil((resetTime - Date.now()) / 1000) }
          : undefined,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle security validation errors
   */
  handleSecurityValidationError(error: string, riskLevel?: string): never {
    const statusCode =
      riskLevel === 'high' ? HttpStatus.FORBIDDEN : HttpStatus.UNAUTHORIZED;

    const oauthError: OAuthError = {
      code: 'SECURITY_VALIDATION_FAILED',
      message: `Security validation failed: ${error}`,
      statusCode,
      details: {
        securityError: error,
        riskLevel,
      },
      timestamp: new Date(),
      context: 'Security Validation',
    };

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Create user-friendly error response for OAuth callback
   */
  createCallbackErrorResponse(
    error: string,
    description?: string,
    state?: string,
  ): OAuthErrorResponse {
    return {
      error,
      error_description:
        description || 'An error occurred during OAuth authentication',
      state,
    };
  }

  /**
   * Categorize generic errors into OAuth-specific errors
   */
  private categorizeError(error: any, context?: string): OAuthError {
    if (error.code === 'INVALID_OAUTH_STATE') {
      return {
        code: error.code,
        message: error.message,
        statusCode: HttpStatus.UNAUTHORIZED,
        details: error.details,
        timestamp: new Date(),
        context: context || 'OAuth State',
      };
    }

    if (error.code === 'CSRF_TOKEN_MISMATCH') {
      return {
        code: error.code,
        message: error.message,
        statusCode: HttpStatus.FORBIDDEN,
        details: error.details,
        timestamp: new Date(),
        context: context || 'CSRF Protection',
      };
    }

    if (error.code === 'RATE_LIMIT_EXCEEDED') {
      return {
        code: error.code,
        message: error.message,
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        details: error.details,
        timestamp: new Date(),
        context: context || 'Rate Limiting',
      };
    }

    // Default OAuth error
    return {
      code: 'OAUTH_ERROR',
      message: error.message || 'OAuth authentication failed',
      statusCode: error.statusCode || HttpStatus.UNAUTHORIZED,
      details: { originalError: error },
      timestamp: new Date(),
      context: context || 'OAuth',
    };
  }

  /**
   * Log OAuth errors with appropriate level
   */
  private logError(oauthError: OAuthError): void {
    const logMessage = `OAuth Error [${oauthError.code}]: ${oauthError.message}`;
    const logContext = {
      code: oauthError.code,
      statusCode: oauthError.statusCode,
      context: oauthError.context,
      details: oauthError.details,
      timestamp: oauthError.timestamp,
    };

    switch (oauthError.statusCode) {
      case HttpStatus.INTERNAL_SERVER_ERROR:
        this.logger.error(logMessage, logContext);
        break;
      case HttpStatus.FORBIDDEN:
      case HttpStatus.UNAUTHORIZED:
        this.logger.warn(logMessage, logContext);
        break;
      case HttpStatus.TOO_MANY_REQUESTS:
        this.logger.warn(logMessage, logContext);
        break;
      default:
        this.logger.log(logMessage, logContext);
    }
  }

  /**
   * Handle network-related errors
   */
  handleNetworkError(error: any, context?: string): never {
    let oauthError: OAuthError;

    if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      oauthError = {
        code: 'NETWORK_CONNECTION_ERROR',
        message: 'Unable to connect to authentication service',
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        details: {
          networkError: error.code,
          canRetry: true,
          retryAfter: 30,
        },
        timestamp: new Date(),
        context: context || 'Network Connection',
      };
    } else if (error.code === 'ETIMEDOUT') {
      oauthError = {
        code: 'NETWORK_TIMEOUT_ERROR',
        message: 'Authentication request timed out',
        statusCode: HttpStatus.REQUEST_TIMEOUT,
        details: {
          networkError: error.code,
          canRetry: true,
          retryAfter: 10,
        },
        timestamp: new Date(),
        context: context || 'Network Timeout',
      };
    } else {
      oauthError = {
        code: 'NETWORK_ERROR',
        message: 'Network error occurred during authentication',
        statusCode: HttpStatus.BAD_GATEWAY,
        details: {
          networkError: error.message,
          canRetry: true,
          retryAfter: 15,
        },
        timestamp: new Date(),
        context: context || 'Network',
      };
    }

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
        canRetry: oauthError.details.canRetry,
        retryAfter: oauthError.details.retryAfter,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle account conflict errors (email already exists)
   */
  handleAccountConflictError(email: string, mode: 'login' | 'signup'): never {
    const oauthError: OAuthError = {
      code: 'ACCOUNT_CONFLICT',
      message:
        mode === 'signup'
          ? 'An account with this email already exists'
          : 'No account found with this Google account',
      statusCode:
        mode === 'signup' ? HttpStatus.CONFLICT : HttpStatus.UNAUTHORIZED,
      details: {
        email: email ? 'present' : 'missing',
        mode,
        suggestedAction: mode === 'signup' ? 'login' : 'signup',
        alternativeAuth: 'email_password',
      },
      timestamp: new Date(),
      context: 'Account Conflict',
    };

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle token validation errors with specific error types
   */
  handleTokenValidationError(
    error: any,
    tokenType: 'access' | 'id' | 'refresh' = 'access',
  ): never {
    let oauthError: OAuthError;

    if (
      error.message?.includes('Token used too early') ||
      error.message?.includes('nbf')
    ) {
      oauthError = {
        code: 'TOKEN_NOT_YET_VALID',
        message: 'Authentication token is not yet valid',
        statusCode: HttpStatus.UNAUTHORIZED,
        details: {
          tokenType,
          canRetry: true,
          retryAfter: 5,
        },
        timestamp: new Date(),
        context: 'Token Validation',
      };
    } else if (
      error.message?.includes('Token used too late') ||
      error.message?.includes('exp')
    ) {
      oauthError = {
        code: 'TOKEN_EXPIRED',
        message: 'Authentication token has expired',
        statusCode: HttpStatus.UNAUTHORIZED,
        details: {
          tokenType,
          canRetry: false,
          requiresReauth: true,
        },
        timestamp: new Date(),
        context: 'Token Validation',
      };
    } else if (error.message?.includes('Invalid signature')) {
      oauthError = {
        code: 'TOKEN_INVALID_SIGNATURE',
        message: 'Authentication token signature is invalid',
        statusCode: HttpStatus.UNAUTHORIZED,
        details: {
          tokenType,
          canRetry: false,
          requiresReauth: true,
        },
        timestamp: new Date(),
        context: 'Token Validation',
      };
    } else {
      oauthError = {
        code: 'TOKEN_VALIDATION_FAILED',
        message: 'Authentication token validation failed',
        statusCode: HttpStatus.UNAUTHORIZED,
        details: {
          tokenType,
          originalError: error.message,
          canRetry: false,
          requiresReauth: true,
        },
        timestamp: new Date(),
        context: 'Token Validation',
      };
    }

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Handle user profile validation errors
   */
  handleProfileValidationError(profile: any, requiredFields: string[]): never {
    const missingFields = requiredFields.filter((field) => !profile[field]);

    const oauthError: OAuthError = {
      code: 'PROFILE_VALIDATION_FAILED',
      message: 'Google profile is missing required information',
      statusCode: HttpStatus.BAD_REQUEST,
      details: {
        missingFields,
        availableFields: Object.keys(profile || {}),
        canRetry: false,
        requiresManualSignup: true,
      },
      timestamp: new Date(),
      context: 'Profile Validation',
    };

    this.logError(oauthError);
    throw new HttpException(
      {
        statusCode: oauthError.statusCode,
        message: oauthError.message,
        error: oauthError.code,
        details: oauthError.details,
      },
      oauthError.statusCode,
    );
  }

  /**
   * Check if error is recoverable (user can retry)
   */
  isRecoverableError(error: OAuthError): boolean {
    const recoverableErrors = [
      'RATE_LIMIT_EXCEEDED',
      'GOOGLE_OAUTH_UNKNOWN_ERROR',
      'NETWORK_ERROR',
      'NETWORK_CONNECTION_ERROR',
      'NETWORK_TIMEOUT_ERROR',
      'TOKEN_NOT_YET_VALID',
    ];

    return recoverableErrors.includes(error.code);
  }

  /**
   * Get retry delay in seconds for recoverable errors
   */
  getRetryDelay(error: OAuthError): number {
    switch (error.code) {
      case 'RATE_LIMIT_EXCEEDED':
        return error.details?.retryAfter || 60;
      case 'NETWORK_CONNECTION_ERROR':
        return error.details?.retryAfter || 30;
      case 'NETWORK_TIMEOUT_ERROR':
        return error.details?.retryAfter || 10;
      case 'TOKEN_NOT_YET_VALID':
        return error.details?.retryAfter || 5;
      default:
        return 15;
    }
  }

  /**
   * Get suggested action for error recovery
   */
  getSuggestedAction(error: OAuthError): string {
    switch (error.code) {
      case 'INVALID_OAUTH_STATE':
        return 'Please restart the authentication process';
      case 'CSRF_TOKEN_MISMATCH':
        return 'Please refresh the page and try again';
      case 'RATE_LIMIT_EXCEEDED':
        return 'Please wait a few minutes before trying again';
      case 'INVALID_AUTHORIZATION_CODE':
        return 'Please restart the authentication process';
      case 'GOOGLE_OAUTH_ERROR':
        return 'Please try signing in with Google again';
      case 'NETWORK_CONNECTION_ERROR':
        return 'Please check your internet connection and try again';
      case 'NETWORK_TIMEOUT_ERROR':
        return 'The request timed out. Please try again';
      case 'TOKEN_EXPIRED':
        return 'Your session has expired. Please sign in again';
      case 'TOKEN_NOT_YET_VALID':
        return 'Please wait a moment and try again';
      case 'ACCOUNT_CONFLICT':
        return error.details?.mode === 'signup'
          ? 'Please sign in with your existing account instead'
          : 'Please create an account first';
      case 'PROFILE_VALIDATION_FAILED':
        return 'Please ensure your Google account has all required information or sign up manually';
      default:
        return 'Please try again or contact support if the problem persists';
    }
  }

  /**
   * Get alternative authentication method suggestion
   */
  getAlternativeAuthMethod(error: OAuthError): string | null {
    switch (error.code) {
      case 'ACCOUNT_CONFLICT':
      case 'PROFILE_VALIDATION_FAILED':
      case 'GOOGLE_OAUTH_ERROR':
        return 'email_password';
      case 'RATE_LIMIT_EXCEEDED':
        return 'email_password';
      default:
        return null;
    }
  }

  /**
   * Create comprehensive error response for frontend
   */
  createErrorResponse(error: OAuthError): {
    error: string;
    message: string;
    canRetry: boolean;
    retryAfter?: number;
    suggestedAction: string;
    alternativeAuth?: string;
    details?: any;
  } {
    return {
      error: error.code,
      message: error.message,
      canRetry: this.isRecoverableError(error),
      retryAfter: this.isRecoverableError(error)
        ? this.getRetryDelay(error)
        : undefined,
      suggestedAction: this.getSuggestedAction(error),
      alternativeAuth: this.getAlternativeAuthMethod(error) || undefined,
      details: error.details,
    };
  }
}
