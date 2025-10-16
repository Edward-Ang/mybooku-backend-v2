import { Test, TestingModule } from '@nestjs/testing';
import { HttpException, HttpStatus } from '@nestjs/common';
import { AuthService } from '../auth.service';
import { AuthController } from '../auth.controller';
import { OAuthErrorHandlerService } from '../services/oauth-error-handler.service';
import { GoogleTokenValidationService } from '../services/google-token-validation.service';
import {
  OAuthStateService,
  OAuthStateData,
} from '../services/oauth-state.service';
import { OAuthSecurityService } from '../services/oauth-security.service';
import { SecureTokenStorageService } from '../services/secure-token-storage.service';
import { UsersService } from '../../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Business } from '../../business/entities/business.entity';
import { SubAccount } from '../../sub-accounts/entities/sub-account.entity';

describe('OAuth Error Handling Integration', () => {
  let authController: AuthController;
  let authService: AuthService;
  let oauthErrorHandler: OAuthErrorHandlerService;
  let googleTokenValidationService: GoogleTokenValidationService;
  let oauthStateService: OAuthStateService;
  let oauthSecurityService: OAuthSecurityService;

  // Helper function to create mock state data
  const createMockStateData = (
    mode: 'login' | 'signup' = 'login',
  ): OAuthStateData => ({
    id: 'test-state-id',
    mode,
    redirectUrl: '/dashboard',
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + 600000), // 10 minutes from now
    nonce: 'test-nonce',
    csrfToken: 'test-csrf-token',
    clientIp: '127.0.0.1',
    userAgent: 'test-agent',
  });

  const mockUsersService = {
    findUserByGoogleId: jest.fn(),
    findUserByEmail: jest.fn(),
    createGoogleUser: jest.fn(),
    linkGoogleAccount: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string) => {
      const config = {
        'app.google.clientId': 'test-client-id',
        'app.google.clientSecret': 'test-client-secret',
        'app.google.redirectUri': 'http://localhost:3000/auth/google/callback',
        'app.jwt.secret': 'test-jwt-secret',
      };
      return config[key];
    }),
  };

  const mockBusinessRepository = {
    findOne: jest.fn(),
  };

  const mockSubAccountRepository = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        AuthService,
        OAuthErrorHandlerService,
        GoogleTokenValidationService,
        OAuthStateService,
        OAuthSecurityService,
        SecureTokenStorageService,
        {
          provide: UsersService,
          useValue: mockUsersService,
        },
        {
          provide: JwtService,
          useValue: mockJwtService,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: getRepositoryToken(Business),
          useValue: mockBusinessRepository,
        },
        {
          provide: getRepositoryToken(SubAccount),
          useValue: mockSubAccountRepository,
        },
      ],
    }).compile();

    authController = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);
    oauthErrorHandler = module.get<OAuthErrorHandlerService>(
      OAuthErrorHandlerService,
    );
    googleTokenValidationService = module.get<GoogleTokenValidationService>(
      GoogleTokenValidationService,
    );
    oauthStateService = module.get<OAuthStateService>(OAuthStateService);
    oauthSecurityService =
      module.get<OAuthSecurityService>(OAuthSecurityService);
  });

  describe('Network Error Handling', () => {
    it('should handle network connection errors during token validation', async () => {
      // Mock network error
      const networkError = new Error('Connection refused');
      (networkError as any).code = 'ECONNREFUSED';

      jest
        .spyOn(googleTokenValidationService, 'validateAuthorizationCode')
        .mockRejectedValue(networkError);

      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: true,
        stateData: createMockStateData('login'),
      });

      const googleAuthDto = { code: 'test-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
        expect(error.getResponse()).toMatchObject({
          error: 'NETWORK_CONNECTION_ERROR',
          message: 'Unable to connect to authentication service',
          canRetry: true,
          retryAfter: 30,
        });
      }
    });

    it('should handle timeout errors during token validation', async () => {
      const timeoutError = new Error('Request timeout');
      (timeoutError as any).code = 'ETIMEDOUT';

      jest
        .spyOn(googleTokenValidationService, 'validateAuthorizationCode')
        .mockRejectedValue(timeoutError);

      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: true,
        stateData: createMockStateData('login'),
      });

      const googleAuthDto = { code: 'test-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.REQUEST_TIMEOUT);
        expect(error.getResponse()).toMatchObject({
          error: 'NETWORK_TIMEOUT_ERROR',
          message: 'Authentication request timed out',
          canRetry: true,
          retryAfter: 10,
        });
      }
    });
  });

  describe('Account Conflict Handling', () => {
    it('should handle signup with existing email', async () => {
      const mockGoogleProfile = {
        id: 'google-123',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://example.com/photo.jpg',
        email_verified: true,
      };

      const mockExistingUser = {
        id: 'user-123',
        email: 'test@example.com',
        name: 'Existing User',
      };

      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: true,
        stateData: createMockStateData('signup'),
      });

      jest
        .spyOn(googleTokenValidationService, 'validateAuthorizationCode')
        .mockResolvedValue(mockGoogleProfile);

      mockUsersService.findUserByGoogleId.mockResolvedValue(null);
      mockUsersService.findUserByEmail.mockResolvedValue(mockExistingUser);

      const googleAuthDto = { code: 'test-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
        expect(error.getResponse()).toMatchObject({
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

    it('should handle login with non-existent Google account', async () => {
      const mockGoogleProfile = {
        id: 'google-123',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://example.com/photo.jpg',
        email_verified: true,
      };

      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: true,
        stateData: createMockStateData('login'),
      });

      jest
        .spyOn(googleTokenValidationService, 'validateAuthorizationCode')
        .mockResolvedValue(mockGoogleProfile);

      mockUsersService.findUserByGoogleId.mockResolvedValue(null);
      mockUsersService.findUserByEmail.mockResolvedValue(null);

      const googleAuthDto = { code: 'test-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.CONFLICT);
        expect(error.getResponse()).toMatchObject({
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

  describe('Profile Validation Handling', () => {
    it('should handle incomplete Google profile', async () => {
      const incompleteProfile = {
        id: 'google-123',
        name: 'Test User',
        // Missing email field
      };

      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: true,
        stateData: createMockStateData('signup'),
      });

      jest
        .spyOn(googleTokenValidationService, 'validateAuthorizationCode')
        .mockResolvedValue(incompleteProfile as any);

      const googleAuthDto = { code: 'test-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.BAD_REQUEST);
        expect(error.getResponse()).toMatchObject({
          error: 'PROFILE_VALIDATION_FAILED',
          message: 'Google profile is missing required information',
          details: {
            missingFields: ['email'],
            canRetry: false,
            requiresManualSignup: true,
          },
        });
      }
    });
  });

  describe('Token Validation Handling', () => {
    it('should handle expired authorization code', async () => {
      const expiredTokenError = new Error(
        'Token used too late, exp claim is in the past',
      );

      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: true,
        stateData: createMockStateData('login'),
      });

      jest
        .spyOn(googleTokenValidationService, 'validateAuthorizationCode')
        .mockRejectedValue(expiredTokenError);

      const googleAuthDto = { code: 'expired-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
        expect(error.getResponse()).toMatchObject({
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

    it('should handle invalid token signature', async () => {
      const invalidSignatureError = new Error('Invalid signature');

      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: true,
        stateData: createMockStateData('login'),
      });

      jest
        .spyOn(googleTokenValidationService, 'validateAuthorizationCode')
        .mockRejectedValue(invalidSignatureError);

      const googleAuthDto = { code: 'invalid-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
        expect(error.getResponse()).toMatchObject({
          error: 'TOKEN_INVALID_SIGNATURE',
          message: 'Authentication token signature is invalid',
          details: {
            tokenType: 'access',
            canRetry: false,
            requiresReauth: true,
          },
        });
      }
    });
  });

  describe('Security Validation Handling', () => {
    it('should handle invalid OAuth state', async () => {
      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({ isValid: true });

      jest.spyOn(oauthStateService, 'validateState').mockReturnValue({
        isValid: false,
        error: 'State parameter has expired',
      });

      const googleAuthDto = { code: 'test-code', state: 'invalid-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
        expect(error.getResponse()).toMatchObject({
          error: 'INVALID_OAUTH_STATE',
          message: 'OAuth state validation failed: State parameter has expired',
        });
      }
    });

    it('should handle security validation failure', async () => {
      jest
        .spyOn(oauthSecurityService, 'validateSecurityContext')
        .mockReturnValue({
          isValid: false,
          error: 'Suspicious request pattern detected',
          riskLevel: 'high',
        });

      const googleAuthDto = { code: 'test-code', state: 'test-state' };

      await expect(
        authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        ),
      ).rejects.toThrow(HttpException);

      try {
        await authController.authenticateWithGoogle(
          googleAuthDto,
          '127.0.0.1',
          'test-agent',
          'csrf-token',
        );
      } catch (error) {
        expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
        expect(error.getResponse()).toMatchObject({
          error: 'SECURITY_VALIDATION_FAILED',
          message:
            'Security validation failed: Suspicious request pattern detected',
        });
      }
    });
  });
});
