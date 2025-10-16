import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { OAuthSecurityService } from '../oauth-security.service';

describe('OAuthSecurityService', () => {
  let service: OAuthSecurityService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OAuthSecurityService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('http://localhost:3000'),
          },
        },
      ],
    }).compile();

    service = module.get<OAuthSecurityService>(OAuthSecurityService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('validateSecurityContext', () => {
    it('should validate a valid security context', () => {
      const context = {
        clientIp: '127.0.0.1',
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        referer: 'http://localhost:3000/login',
        timestamp: new Date(),
      };

      const result = service.validateSecurityContext(context);

      expect(result.isValid).toBe(true);
      expect(result.riskLevel).toBe('low');
    });

    it('should reject suspicious user agent', () => {
      const context = {
        clientIp: '127.0.0.1',
        userAgent: 'python-requests/2.25.1',
        timestamp: new Date(),
      };

      const result = service.validateSecurityContext(context);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Suspicious User-Agent detected');
    });

    it('should reject missing user agent', () => {
      const context = {
        clientIp: '127.0.0.1',
        timestamp: new Date(),
      };

      const result = service.validateSecurityContext(context);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Missing User-Agent header');
    });

    it('should reject invalid referer origin', () => {
      const context = {
        clientIp: '127.0.0.1',
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        referer: 'http://malicious-site.com/attack',
        timestamp: new Date(),
      };

      const result = service.validateSecurityContext(context);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Invalid referer origin');
    });

    it('should reject old timestamp', () => {
      const oldTimestamp = new Date(Date.now() - 10 * 60 * 1000); // 10 minutes ago
      const context = {
        clientIp: '127.0.0.1',
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        timestamp: oldTimestamp,
      };

      const result = service.validateSecurityContext(context);

      expect(result.isValid).toBe(false);
      expect(result.error).toContain('Request timestamp too old');
    });
  });

  describe('rate limiting', () => {
    it('should allow requests within rate limit', () => {
      const context = {
        clientIp: '192.168.1.1',
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        timestamp: new Date(),
      };

      // Make several requests within limit
      for (let i = 0; i < 5; i++) {
        const result = service.validateSecurityContext(context);
        expect(result.isValid).toBe(true);
      }
    });

    it('should track rate limit status', () => {
      const ip = '192.168.1.2';
      const context = {
        clientIp: ip,
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        timestamp: new Date(),
      };

      // Make a request to initialize rate limiting
      service.validateSecurityContext(context);

      const status = service.getRateLimitStatus(ip);
      expect(status).toBeDefined();
      expect(status!.count).toBe(1);
      expect(status!.remaining).toBeGreaterThan(0);
    });
  });

  describe('PKCE methods', () => {
    it('should generate code verifier', () => {
      const verifier = service.generateCodeVerifier();

      expect(verifier).toBeDefined();
      expect(typeof verifier).toBe('string');
      expect(verifier.length).toBeGreaterThan(0);
    });

    it('should generate code challenge from verifier', () => {
      const verifier = service.generateCodeVerifier();
      const challenge = service.generateCodeChallenge(verifier);

      expect(challenge).toBeDefined();
      expect(typeof challenge).toBe('string');
      expect(challenge.length).toBeGreaterThan(0);
      expect(challenge).not.toBe(verifier);
    });

    it('should verify code challenge correctly', () => {
      const verifier = service.generateCodeVerifier();
      const challenge = service.generateCodeChallenge(verifier);

      const isValid = service.verifyCodeChallenge(verifier, challenge);
      expect(isValid).toBe(true);

      const isInvalid = service.verifyCodeChallenge(
        'wrong-verifier',
        challenge,
      );
      expect(isInvalid).toBe(false);
    });
  });

  describe('suspicious IP management', () => {
    it('should mark and check suspicious IPs', () => {
      const ip = '10.0.0.1';

      expect(service.isSuspiciousIP(ip)).toBe(false);

      service.markIPAsSuspicious(ip);
      expect(service.isSuspiciousIP(ip)).toBe(true);

      service.clearSuspiciousIP(ip);
      expect(service.isSuspiciousIP(ip)).toBe(false);
    });
  });

  describe('nonce generation', () => {
    it('should generate unique nonces', () => {
      const nonce1 = service.generateNonce();
      const nonce2 = service.generateNonce();

      expect(nonce1).toBeDefined();
      expect(nonce2).toBeDefined();
      expect(nonce1).not.toBe(nonce2);
      expect(typeof nonce1).toBe('string');
      expect(typeof nonce2).toBe('string');
    });
  });
});
