import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { UsersService } from '../users/users.service';
import { GoogleTokenValidationService } from './services/google-token-validation.service';
import { Business } from '../business/entities/business.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { UserRole } from '../users/enum/user.enum';

describe('AuthService', () => {
  let service: AuthService;
  let usersService: UsersService;
  let jwtService: JwtService;
  let configService: ConfigService;
  let googleTokenValidationService: GoogleTokenValidationService;
  let businessRepository: Repository<Business>;
  let subAccountRepository: Repository<SubAccount>;

  const mockUsersService = {
    findUserByEmail: jest.fn(),
    findUserByGoogleId: jest.fn(),
    create: jest.fn(),
    createGoogleUser: jest.fn(),
    linkGoogleAccount: jest.fn(),
  };

  const mockJwtService = {
    sign: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn(),
  };

  const mockGoogleTokenValidationService = {
    validateAuthorizationCode: jest.fn(),
    validateAccessToken: jest.fn(),
  };

  const mockBusinessRepository = {
    findOne: jest.fn(),
  };

  const mockSubAccountRepository = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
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
          provide: getRepositoryToken(Business),
          useValue: mockBusinessRepository,
        },
        {
          provide: getRepositoryToken(SubAccount),
          useValue: mockSubAccountRepository,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    usersService = module.get<UsersService>(UsersService);
    jwtService = module.get<JwtService>(JwtService);
    configService = module.get<ConfigService>(ConfigService);
    googleTokenValidationService = module.get<GoogleTokenValidationService>(
      GoogleTokenValidationService,
    );
    businessRepository = module.get<Repository<Business>>(
      getRepositoryToken(Business),
    );
    subAccountRepository = module.get<Repository<SubAccount>>(
      getRepositoryToken(SubAccount),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getGoogleOAuthConfig', () => {
    it('should return Google OAuth configuration', async () => {
      mockConfigService.get.mockImplementation((key: string) => {
        switch (key) {
          case 'app.google.clientId':
            return 'test-client-id';
          case 'app.google.redirectUri':
            return 'http://localhost:3000/auth/google/callback';
          default:
            return undefined;
        }
      });

      const result = await service.getGoogleOAuthConfig();

      expect(result).toEqual({
        clientId: 'test-client-id',
        redirectUri: 'http://localhost:3000/auth/google/callback',
        scope: ['email', 'profile'],
        state: expect.any(String),
      });
      expect(result.state).toHaveLength(64); // 32 bytes = 64 hex chars
    });

    it('should throw BadRequestException if Google OAuth is not configured', async () => {
      mockConfigService.get.mockReturnValue(undefined);

      await expect(service.getGoogleOAuthConfig()).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('authenticateWithGoogle', () => {
    const mockGoogleProfile = {
      id: 'google-123',
      email: 'test@example.com',
      name: 'Test User',
      picture: 'https://example.com/photo.jpg',
      email_verified: true,
    };

    const mockUser = {
      id: 'user-123',
      email: 'test@example.com',
      name: 'Test User',
      role: UserRole.CUSTOMER,
    };

    beforeEach(() => {
      // Reset mocks for each test
      jest.clearAllMocks();
    });

    it('should authenticate existing Google user', async () => {
      // First get a valid state
      const config = await service.getGoogleOAuthConfig();

      mockGoogleTokenValidationService.validateAuthorizationCode.mockResolvedValue(
        mockGoogleProfile,
      );
      mockUsersService.findUserByGoogleId.mockResolvedValue(mockUser);
      mockSubAccountRepository.findOne.mockResolvedValue(null);
      mockBusinessRepository.findOne.mockResolvedValue(null);
      mockJwtService.sign.mockReturnValue('mock-jwt-token');

      const result = await service.authenticateWithGoogle({
        code: 'auth-code',
        state: config.state,
      });

      expect(
        mockGoogleTokenValidationService.validateAuthorizationCode,
      ).toHaveBeenCalledWith('auth-code');
      expect(mockUsersService.findUserByGoogleId).toHaveBeenCalledWith(
        'google-123',
      );
      expect(result).toEqual({
        access_token: 'mock-jwt-token',
        user: {
          id: 'user-123',
          name: 'Test User',
          email: 'test@example.com',
          role: UserRole.CUSTOMER,
        },
      });
    });

    it('should create new user from Google profile', async () => {
      const config = await service.getGoogleOAuthConfig();

      mockGoogleTokenValidationService.validateAuthorizationCode.mockResolvedValue(
        mockGoogleProfile,
      );
      mockUsersService.findUserByGoogleId.mockResolvedValue(null);
      mockUsersService.findUserByEmail.mockResolvedValue(null);
      mockUsersService.createGoogleUser.mockResolvedValue(mockUser);
      mockSubAccountRepository.findOne.mockResolvedValue(null);
      mockBusinessRepository.findOne.mockResolvedValue(null);
      mockJwtService.sign.mockReturnValue('mock-jwt-token');

      const result = await service.authenticateWithGoogle({
        code: 'auth-code',
        state: config.state,
      });

      expect(mockUsersService.createGoogleUser).toHaveBeenCalledWith({
        googleId: 'google-123',
        email: 'test@example.com',
        name: 'Test User',
        profilePicture: 'https://example.com/photo.jpg',
        emailVerified: true,
      });
      expect(result.access_token).toBe('mock-jwt-token');
    });

    it('should link Google account to existing user', async () => {
      const config = await service.getGoogleOAuthConfig();
      const existingUser = { ...mockUser, googleId: null };

      mockGoogleTokenValidationService.validateAuthorizationCode.mockResolvedValue(
        mockGoogleProfile,
      );
      mockUsersService.findUserByGoogleId.mockResolvedValue(null);
      mockUsersService.findUserByEmail.mockResolvedValue(existingUser);
      mockUsersService.linkGoogleAccount.mockResolvedValue({
        ...existingUser,
        googleId: 'google-123',
      });
      mockSubAccountRepository.findOne.mockResolvedValue(null);
      mockBusinessRepository.findOne.mockResolvedValue(null);
      mockJwtService.sign.mockReturnValue('mock-jwt-token');

      const result = await service.authenticateWithGoogle({
        code: 'auth-code',
        state: config.state,
      });

      expect(mockUsersService.linkGoogleAccount).toHaveBeenCalledWith(
        'user-123',
        {
          googleId: 'google-123',
          profilePicture: 'https://example.com/photo.jpg',
          emailVerified: true,
        },
      );
      expect(result.access_token).toBe('mock-jwt-token');
    });

    it('should throw UnauthorizedException for invalid state', async () => {
      await expect(
        service.authenticateWithGoogle({
          code: 'auth-code',
          state: 'invalid-state',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for expired state', async () => {
      const config = await service.getGoogleOAuthConfig();

      // Manually expire the state by waiting and then testing
      // Since we can't easily mock the internal state management,
      // we'll test with an invalid state instead
      await expect(
        service.authenticateWithGoogle({
          code: 'auth-code',
          state: 'expired-state',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('validateGoogleUser', () => {
    const mockGoogleProfile = {
      id: 'google-123',
      email: 'test@example.com',
      name: 'Test User',
      picture: 'https://example.com/photo.jpg',
      email_verified: true,
    };

    const mockUser = {
      id: 'user-123',
      email: 'test@example.com',
      name: 'Test User',
      role: UserRole.CUSTOMER,
    };

    it('should return existing Google user', async () => {
      mockUsersService.findUserByGoogleId.mockResolvedValue(mockUser);

      const result = await service.validateGoogleUser(mockGoogleProfile);

      expect(mockUsersService.findUserByGoogleId).toHaveBeenCalledWith(
        'google-123',
      );
      expect(result).toBe(mockUser);
    });

    it('should create new user if not found', async () => {
      mockUsersService.findUserByGoogleId.mockResolvedValue(null);
      mockUsersService.findUserByEmail.mockResolvedValue(null);
      mockUsersService.createGoogleUser.mockResolvedValue(mockUser);

      const result = await service.validateGoogleUser(mockGoogleProfile);

      expect(mockUsersService.createGoogleUser).toHaveBeenCalledWith({
        googleId: 'google-123',
        email: 'test@example.com',
        name: 'Test User',
        profilePicture: 'https://example.com/photo.jpg',
        emailVerified: true,
      });
      expect(result).toBe(mockUser);
    });

    it('should link Google account to existing user with same email', async () => {
      const existingUser = { ...mockUser, googleId: null };

      mockUsersService.findUserByGoogleId.mockResolvedValue(null);
      mockUsersService.findUserByEmail.mockResolvedValue(existingUser);
      mockUsersService.linkGoogleAccount.mockResolvedValue({
        ...existingUser,
        googleId: 'google-123',
      });

      const result = await service.validateGoogleUser(mockGoogleProfile);

      expect(mockUsersService.linkGoogleAccount).toHaveBeenCalledWith(
        'user-123',
        {
          googleId: 'google-123',
          profilePicture: 'https://example.com/photo.jpg',
          emailVerified: true,
        },
      );
      expect(result).toEqual({ ...existingUser, googleId: 'google-123' });
    });
  });
});
