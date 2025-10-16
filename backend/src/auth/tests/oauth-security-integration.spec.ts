import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { OAuthStateService } from '../oauth-state.service';
import { OAuthSecurityService } from '../oauth-security.service';
import { OAuthErrorHandlerService } from '../oauth-error-handler.service';
import { SecureTokenStorageService } from '../secure-token-storage.service';

describe('OAuth Security Integration', () => {
  let stateService: OAuthStateService;
  let securityService: OAuthSecurityService;
  let errorHandler: OAuthErrorHandlerService;
  let tokenStorage: SecureTokenStorageService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OAuthStateService,
        OAuthSecurityService,
        OAuthErrorHandlerService,
        SecureTokenStorageService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockImplementation((key: string) => {
              switch (key) {
                case 'app.jwt.secret':
                  return 'test-jwt-secret-for-integration';
                case 'app.frontendUrl':
                  return 'http://localhost:3000';
                default:
                  return undefined;
              }
            }),
          },
        },
      ],
    }).compile();

    stateService = module.get<OAuthStateService>(OAuthStateService);
    securityService = module.get<OAuthSecurityService>(OAuthSecurityService);
    errorHandler = module.get<OAuthErrorHandlerService>(
      OAuthErrorHandlerService,
    );
    tokenStorage = module.get<SecureTokenStorageService>(
      SecureTokenStorageService,
    );
  });

  describe('Complete OAuth Flow Security', () => {
    it('should handle a complete secure OAuth flow', () => {
      const clientIp = '192.168.1.100';
      const userAgent =
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
      const referer = 'http://localhost:3000/login';

      // 1. Validate security context
      const securityValidation = securityService.validateSecurityContext({
        clientIp,
        userAgent,
        referer,
        timestamp: new Date(),
      });

      expect(securityValidation.isValid).toBe(true);
      expect(securityValidation.riskLevel).toBe('low');

      // 2. Generate secure state
      const { state, csrfToken } = stateService.generateState(
        'login',
        '/dashboard',
        clientIp,
        userAgent,
      );

      expect(state).toBeDefined();
      expect(csrfToken).toBeDefined();

      // 3. Validate state with CSRF protection
      const stateValidation = stateService.validateState(
        state,
        csrfToken,
        clientIp,
        userAgent,
      );

      expect(stateValidation.isValid).toBe(true);
      expect(stateValidation.stateData).toBeDefined();
      expect(stateValidation.stateData!.mode).toBe('login');

      // 4. Consume state after successful authentication
      const consumed = stateService.consumeState(stateValidation.stateData!.id);
      expect(consumed).toBe(true);

      // 5. Store authentication token securely
      const tokenId = 'integration-test-token';
      const accessToken = 'jwt-access-token-example';

      tokenStorage.storeToken(tokenId, accessToken, {
        userId: 'user-123',
        tokenType: 'access',
        provider: 'google',
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      });

      // 6. Retrieve and validate stored token
      const tokenValidation = tokenStorage.retrieveToken(tokenId);
      expect(tokenValidation.isValid).toBe(true);
      expect(tokenValidation.token).toBe(accessToken);
      expect(tokenValidation.metadata!.userId).toBe('user-123');
    });

    it('should reject suspicious security context', () => {
      const suspiciousContext = {
        clientIp: '10.0.0.1',
        userAgent: 'python-requests/2.25.1', // Suspicious bot user agent
        referer: 'http://malicious-site.com/attack',
        timestamp: new Date(),
      };

      const securityValidation =
        securityService.validateSecurityContext(suspiciousContext);

      expect(securityValidation.isValid).toBe(false);
      expect(securityValidation.error).toContain(
        'Suspicious User-Agent detected',
      );
    });

    it('should handle CSRF token mismatch', () => {
      const { state } = stateService.generateState(
        'login',
        '/dashboard',
        '127.0.0.1',
        'valid-agent',
      );

      const stateValidation = stateService.validateState(
        state,
        'wrong-csrf-token',
        '127.0.0.1',
        'valid-agent',
      );

      expect(stateValidation.isValid).toBe(false);
      expect(stateValidation.error).toBe('CSRF token mismatch');
    });

    it('should handle rate limiting', () => {
      const clientIp = '192.168.1.200';
      const context = {
        clientIp,
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        timestamp: new Date(),
      };

      // Make requests up to the limit
      for (let i = 0; i < 10; i++) {
        const result = securityService.validateSecurityContext(context);
        expect(result.isValid).toBe(true);
      }

      // Next request should be rate limited
      const rateLimitedResult =
        securityService.validateSecurityContext(context);
      expect(rateLimitedResult.isValid).toBe(false);
      expect(rateLimitedResult.error).toBe('Rate limit exceeded');

      // Check rate limit status
      const rateLimitStatus = securityService.getRateLimitStatus(clientIp);
      expect(rateLimitStatus).toBeDefined();
      expect(rateLimitStatus!.remaining).toBe(0);
    });

    it('should handle PKCE flow', () => {
      // Generate PKCE parameters
      const codeVerifier = securityService.generateCodeVerifier();
      const codeChallenge = securityService.generateCodeChallenge(codeVerifier);

      expect(codeVerifier).toBeDefined();
      expect(codeChallenge).toBeDefined();
      expect(codeVerifier).not.toBe(codeChallenge);

      // Verify PKCE challenge
      const isValid = securityService.verifyCodeChallenge(
        codeVerifier,
        codeChallenge,
      );
      expect(isValid).toBe(true);

      // Verify with wrong verifier
      const wrongVerifier = securityService.generateCodeVerifier();
      const isInvalid = securityService.verifyCodeChallenge(
        wrongVerifier,
        codeChallenge,
      );
      expect(isInvalid).toBe(false);
    });

    it('should manage user sessions securely', () => {
      const userId = 'user-session-test';

      // Store multiple tokens for the user
      const tokenIds = ['session-1', 'session-2', 'session-3'];

      tokenIds.forEach((tokenId, index) => {
        tokenStorage.storeToken(tokenId, `access-token-${index}`, {
          userId,
          tokenType: 'access',
          provider: 'google',
          issuedAt: new Date(),
        });
      });

      // Get user token IDs
      const userTokenIds = tokenStorage.getUserTokenIds(userId);
      expect(userTokenIds).toHaveLength(3);
      expect(userTokenIds).toEqual(expect.arrayContaining(tokenIds));

      // Remove all user tokens (logout all sessions)
      const removedCount = tokenStorage.removeUserTokens(userId);
      expect(removedCount).toBe(3);

      // Verify tokens are removed
      tokenIds.forEach((tokenId) => {
        const result = tokenStorage.retrieveToken(tokenId);
        expect(result.isValid).toBe(false);
      });
    });

    it('should handle error scenarios gracefully', () => {
      // Test state validation error handling
      expect(() => {
        errorHandler.handleStateValidationError(
          'Invalid state format',
          'bad-state',
        );
      }).toThrow();

      // Test CSRF error handling
      expect(() => {
        errorHandler.handleCSRFError({ reason: 'Token mismatch' });
      }).toThrow();

      // Test rate limit error handling
      expect(() => {
        errorHandler.handleRateLimitError('192.168.1.1', Date.now() + 60000);
      }).toThrow();

      // Test security validation error handling
      expect(() => {
        errorHandler.handleSecurityValidationError(
          'Suspicious activity detected',
          'high',
        );
      }).toThrow();
    });
  });

  describe('Security Monitoring', () => {
    it('should track suspicious IPs', () => {
      const suspiciousIp = '10.0.0.100';

      expect(securityService.isSuspiciousIP(suspiciousIp)).toBe(false);

      securityService.markIPAsSuspicious(suspiciousIp);
      expect(securityService.isSuspiciousIP(suspiciousIp)).toBe(true);

      securityService.clearSuspiciousIP(suspiciousIp);
      expect(securityService.isSuspiciousIP(suspiciousIp)).toBe(false);
    });

    it('should provide storage statistics', () => {
      // Store tokens with different types and providers
      tokenStorage.storeToken('stats-1', 'token-1', {
        userId: 'user-1',
        tokenType: 'access',
        provider: 'google',
        issuedAt: new Date(),
      });

      tokenStorage.storeToken('stats-2', 'token-2', {
        userId: 'user-2',
        tokenType: 'refresh',
        provider: 'local',
        issuedAt: new Date(),
      });

      const stats = tokenStorage.getStorageStats();

      expect(stats.totalTokens).toBeGreaterThanOrEqual(2);
      expect(stats.tokensByType.access).toBeGreaterThanOrEqual(1);
      expect(stats.tokensByType.refresh).toBeGreaterThanOrEqual(1);
      expect(stats.tokensByProvider.google).toBeGreaterThanOrEqual(1);
      expect(stats.tokensByProvider.local).toBeGreaterThanOrEqual(1);
    });

    it('should track active OAuth states', () => {
      const initialCount = stateService.getActiveStatesCount();

      // Generate some states
      stateService.generateState('login');
      stateService.generateState('signup');

      const newCount = stateService.getActiveStatesCount();
      expect(newCount).toBe(initialCount + 2);
    });
  });
});
