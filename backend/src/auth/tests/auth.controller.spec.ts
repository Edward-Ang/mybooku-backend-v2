import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { GoogleAuthDto } from './dto/google-auth.dto';

describe('AuthController', () => {
  let controller: AuthController;
  let authService: AuthService;

  const mockAuthService = {
    register: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
    getGoogleOAuthConfig: jest.fn(),
    authenticateWithGoogle: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: mockAuthService,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
    authService = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getGoogleOAuthConfig', () => {
    it('should return Google OAuth configuration', async () => {
      const mockConfig = {
        clientId: 'test-client-id',
        redirectUri: 'http://localhost:3000/auth/google/callback',
        scope: ['email', 'profile'],
        state: 'test-state',
      };

      mockAuthService.getGoogleOAuthConfig.mockResolvedValue(mockConfig);

      const result = await controller.getGoogleOAuthConfig();

      expect(authService.getGoogleOAuthConfig).toHaveBeenCalled();
      expect(result).toBe(mockConfig);
    });
  });

  describe('authenticateWithGoogle', () => {
    it('should authenticate user with Google OAuth', async () => {
      const googleAuthDto: GoogleAuthDto = {
        code: 'auth-code',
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

      const result = await controller.authenticateWithGoogle(googleAuthDto);

      expect(authService.authenticateWithGoogle).toHaveBeenCalledWith(
        googleAuthDto,
      );
      expect(result).toBe(mockAuthResult);
    });
  });
});
