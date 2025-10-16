import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleTokenValidationService } from './services/google-token-validation.service';
import { OAuthStateService } from './services/oauth-state.service';
import { OAuthSecurityService } from './services/oauth-security.service';
import { OAuthErrorHandlerService } from './services/oauth-error-handler.service';
import { SecureTokenStorageService } from './services/secure-token-storage.service';
import { UsersService } from '../users/users.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Business } from '../business/entities/business.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';

describe('Google OAuth Endpoints', () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockAuthService = {
    getGoogleOAuthConfig: jest.fn(),
    authenticateWithGoogle: jest.fn(),
  };

  const mockUsersService = {};
  const mockJwtService = {};
  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string) => {
      switch (key) {
        case 'app.google.clientId':
          return 'test-client-id';
        case 'app.google.clientSecret':
          return 'test-client-secret';
        case 'app.google.redirectUri':
          return 'http://localhost:3000/auth/google/callback';
        default:
          return undefined;
      }
    }),
  };
  const mockGoogleTokenValidationService = {};
  const mockOAuthStateService = {};
  const mockOAuthSecurityService = {};
  const mockOAuthErrorHandlerService = {};
  const mockSecureTokenStorageService = {};
  const mockBusinessRepository = {};
  const mockSubAccountRepository = {};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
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
          provide: GoogleTokenValidationService,
          useValue: mockGoogleTokenValidationService,
        },
        {
          provide: OAuthStateService,
          useValue: mockOAuthStateService,
        },
        {
          provide: OAuthSecurityService,
          useValue: mockOAuthSecurityService,
        },
        {
          provide: OAuthErrorHandlerService,
          useValue: mockOAuthErrorHandlerService,
        },
        {
          provide: SecureTokenStorageService,
          useValue: mockSecureTokenStorageService,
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

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);
  });

  it('should have getGoogleOAuthConfig endpoint', () => {
    expect(controller.getGoogleOAuthConfig).toBeDefined();
    expect(typeof controller.getGoogleOAuthConfig).toBe('function');
  });

  it('should have authenticateWithGoogle endpoint', () => {
    expect(controller.authenticateWithGoogle).toBeDefined();
    expect(typeof controller.authenticateWithGoogle).toBe('function');
  });

  it('should call authService.getGoogleOAuthConfig when getGoogleOAuthConfig is called', async () => {
    const mockConfig = {
      clientId: 'test-client-id',
      redirectUri: 'http://localhost:3000/auth/google/callback',
      scope: ['email', 'profile'],
      state: 'test-state',
    };

    mockAuthService.getGoogleOAuthConfig.mockResolvedValue(mockConfig);

    const result = await controller.getGoogleOAuthConfig(
      'login',
      '/dashboard',
      '127.0.0.1',
      'test-user-agent',
    );

    expect(mockAuthService.getGoogleOAuthConfig).toHaveBeenCalledWith(
      'login',
      '/dashboard',
      '127.0.0.1',
      'test-user-agent',
    );
    expect(result).toBe(mockConfig);
  });

  it('should call authService.authenticateWithGoogle when authenticateWithGoogle is called', async () => {
    const googleAuthDto = {
      code: 'test-code',
      state: 'test-state',
    };

    const mockAuthResult = {
      access_token: 'jwt-token',
      user: {
        id: 'user-123',
        name: 'Test User',
        email: 'test@example.com',
        role: 'customer',
      },
    };

    mockAuthService.authenticateWithGoogle.mockResolvedValue(mockAuthResult);

    const result = await controller.authenticateWithGoogle(
      googleAuthDto,
      '127.0.0.1',
      'test-user-agent',
      'csrf-token',
    );

    expect(mockAuthService.authenticateWithGoogle).toHaveBeenCalledWith(
      googleAuthDto,
      '127.0.0.1',
      'test-user-agent',
      'csrf-token',
    );
    expect(result).toBe(mockAuthResult);
  });
});
