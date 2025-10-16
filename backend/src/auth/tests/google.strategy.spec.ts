import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { GoogleStrategy } from './google.strategy';

describe('GoogleStrategy', () => {
  let strategy: GoogleStrategy;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GoogleStrategy,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              switch (key) {
                case 'app.google.clientId':
                  return 'test-client-id';
                case 'app.google.clientSecret':
                  return 'test-client-secret';
                case 'app.google.redirectUri':
                  return 'http://localhost:3000/auth/google/callback';
                default:
                  return null;
              }
            }),
          },
        },
      ],
    }).compile();

    strategy = module.get<GoogleStrategy>(GoogleStrategy);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  it('should validate Google user profile', async () => {
    const mockProfile = {
      id: '123456789',
      name: {
        givenName: 'John',
        familyName: 'Doe',
      },
      emails: [{ value: 'john.doe@example.com', verified: true }],
      photos: [{ value: 'https://example.com/photo.jpg' }],
    };

    const mockDone = jest.fn();

    await strategy.validate(
      'access-token',
      'refresh-token',
      mockProfile,
      mockDone,
    );

    expect(mockDone).toHaveBeenCalledWith(null, {
      googleId: '123456789',
      email: 'john.doe@example.com',
      name: 'John Doe',
      profilePicture: 'https://example.com/photo.jpg',
      emailVerified: true,
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
  });

  it('should throw error when Google credentials are missing', () => {
    const mockConfigService = {
      get: jest.fn((key: string) => {
        switch (key) {
          case 'app.google.clientId':
            return null;
          case 'app.google.clientSecret':
            return null;
          default:
            return null;
        }
      }),
    };

    expect(() => {
      new GoogleStrategy(mockConfigService as any);
    }).toThrow('Google OAuth credentials are not configured');
  });
});
