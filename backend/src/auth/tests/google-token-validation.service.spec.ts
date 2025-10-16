import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { GoogleTokenValidationService } from './google-token-validation.service';

// Mock the google-auth-library
jest.mock('google-auth-library');

describe('GoogleTokenValidationService', () => {
  let service: GoogleTokenValidationService;
  let configService: ConfigService;

  const mockConfigService = {
    get: jest.fn(),
  };

  const mockOAuth2Client = {
    getToken: jest.fn(),
    setCredentials: jest.fn(),
    verifyIdToken: jest.fn(),
    generateAuthUrl: jest.fn(),
  };

  beforeEach(async () => {
    // Reset mocks
    jest.clearAllMocks();

    // Mock OAuth2Client constructor
    const { OAuth2Client } = require('google-auth-library');
    OAuth2Client.mockImplementation(() => mockOAuth2Client);

    // Setup config service mock
    mockConfigService.get.mockImplementation((key: string) => {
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
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GoogleTokenValidationService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<GoogleTokenValidationService>(
      GoogleTokenValidationService,
    );
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should throw error if Google OAuth credentials are not configured', async () => {
    mockConfigService.get.mockImplementation((key: string) => {
      if (key === 'app.google.clientId') return undefined;
      if (key === 'app.google.clientSecret') return undefined;
      return 'test-value';
    });

    expect(() => {
      new GoogleTokenValidationService(configService);
    }).toThrow('Google OAuth credentials are not configured');
  });

  describe('validateAuthorizationCode', () => {
    it('should successfully validate authorization code and return user profile', async () => {
      const mockTokens = {
        access_token: 'mock-access-token',
        refresh_token: 'mock-refresh-token',
      };

      const mockUserProfile = {
        id: 'google-user-id',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://example.com/photo.jpg',
        verified_email: true,
      };

      mockOAuth2Client.getToken.mockResolvedValue({ tokens: mockTokens });

      // Mock fetch for getUserProfile
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: jest.fn().mockResolvedValue(mockUserProfile),
      });

      const result = await service.validateAuthorizationCode('test-auth-code');

      expect(mockOAuth2Client.getToken).toHaveBeenCalledWith('test-auth-code');
      expect(mockOAuth2Client.setCredentials).toHaveBeenCalledWith(mockTokens);
      expect(result).toEqual({
        id: 'google-user-id',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://example.com/photo.jpg',
        email_verified: true,
      });
    });

    it('should throw UnauthorizedException if no access token received', async () => {
      mockOAuth2Client.getToken.mockResolvedValue({ tokens: {} });

      await expect(
        service.validateAuthorizationCode('invalid-code'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if token exchange fails', async () => {
      mockOAuth2Client.getToken.mockRejectedValue(
        new Error('Token exchange failed'),
      );

      await expect(
        service.validateAuthorizationCode('invalid-code'),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('validateAccessToken', () => {
    it('should successfully validate access token and return user profile', async () => {
      const mockPayload = {
        sub: 'google-user-id',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://example.com/photo.jpg',
        email_verified: true,
      };

      const mockTicket = {
        getPayload: jest.fn().mockReturnValue(mockPayload),
      };

      mockOAuth2Client.verifyIdToken.mockResolvedValue(mockTicket);

      const result = await service.validateAccessToken('valid-token');

      expect(mockOAuth2Client.verifyIdToken).toHaveBeenCalledWith({
        idToken: 'valid-token',
        audience: 'test-client-id',
      });
      expect(result).toEqual({
        id: 'google-user-id',
        email: 'test@example.com',
        name: 'Test User',
        picture: 'https://example.com/photo.jpg',
        email_verified: true,
      });
    });

    it('should throw UnauthorizedException if token verification fails', async () => {
      mockOAuth2Client.verifyIdToken.mockRejectedValue(
        new Error('Invalid token'),
      );

      await expect(
        service.validateAccessToken('invalid-token'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if payload is empty', async () => {
      const mockTicket = {
        getPayload: jest.fn().mockReturnValue(null),
      };

      mockOAuth2Client.verifyIdToken.mockResolvedValue(mockTicket);

      await expect(service.validateAccessToken('valid-token')).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('generateAuthUrl', () => {
    it('should generate OAuth authorization URL', () => {
      const mockUrl = 'https://accounts.google.com/oauth/authorize?...';
      mockOAuth2Client.generateAuthUrl.mockReturnValue(mockUrl);

      const result = service.generateAuthUrl('test-state');

      expect(mockOAuth2Client.generateAuthUrl).toHaveBeenCalledWith({
        access_type: 'offline',
        scope: ['email', 'profile'],
        state: 'test-state',
        prompt: 'consent',
      });
      expect(result).toBe(mockUrl);
    });
  });
});
