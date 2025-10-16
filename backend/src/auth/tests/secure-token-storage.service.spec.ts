import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { SecureTokenStorageService } from '../secure-token-storage.service';

describe('SecureTokenStorageService', () => {
  let service: SecureTokenStorageService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecureTokenStorageService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockReturnValue('test-jwt-secret'),
          },
        },
      ],
    }).compile();

    service = module.get<SecureTokenStorageService>(SecureTokenStorageService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('storeToken', () => {
    it('should store a token with metadata', () => {
      const tokenId = 'test-token-id';
      const token = 'test-access-token';
      const metadata = {
        userId: 'user-123',
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
      };

      expect(() => {
        service.storeToken(tokenId, token, metadata);
      }).not.toThrow();

      const storedMetadata = service.getTokenMetadata(tokenId);
      expect(storedMetadata).toBeDefined();
      expect(storedMetadata!.userId).toBe(metadata.userId);
      expect(storedMetadata!.tokenType).toBe(metadata.tokenType);
      expect(storedMetadata!.provider).toBe(metadata.provider);
    });
  });

  describe('retrieveToken', () => {
    it('should retrieve a valid stored token', () => {
      const tokenId = 'test-token-id';
      const token = 'test-access-token';
      const metadata = {
        userId: 'user-123',
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
      };

      service.storeToken(tokenId, token, metadata);

      const result = service.retrieveToken(tokenId);

      expect(result.isValid).toBe(true);
      expect(result.token).toBe(token);
      expect(result.metadata).toBeDefined();
      expect(result.metadata!.userId).toBe(metadata.userId);
    });

    it('should reject non-existent token', () => {
      const result = service.retrieveToken('non-existent-token');

      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Token not found');
    });

    it('should reject expired token', () => {
      const tokenId = 'expired-token-id';
      const token = 'test-access-token';
      const metadata = {
        userId: 'user-123',
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() - 60 * 1000), // 1 minute ago (expired)
      };

      service.storeToken(tokenId, token, metadata);

      const result = service.retrieveToken(tokenId);

      expect(result.isValid).toBe(false);
      expect(result.error).toBe('Token has expired');
    });
  });

  describe('removeToken', () => {
    it('should remove a stored token', () => {
      const tokenId = 'test-token-id';
      const token = 'test-access-token';
      const metadata = {
        userId: 'user-123',
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
      };

      service.storeToken(tokenId, token, metadata);

      const removed = service.removeToken(tokenId);
      expect(removed).toBe(true);

      const result = service.retrieveToken(tokenId);
      expect(result.isValid).toBe(false);
    });

    it('should return false for non-existent token', () => {
      const removed = service.removeToken('non-existent-token');
      expect(removed).toBe(false);
    });
  });

  describe('removeUserTokens', () => {
    it('should remove all tokens for a user', () => {
      const userId = 'user-123';
      const metadata = {
        userId,
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
      };

      // Store multiple tokens for the same user
      service.storeToken('token-1', 'access-token-1', metadata);
      service.storeToken('token-2', 'access-token-2', metadata);
      service.storeToken('token-3', 'access-token-3', {
        ...metadata,
        userId: 'other-user',
      });

      const removedCount = service.removeUserTokens(userId);

      expect(removedCount).toBe(2);

      // Verify tokens are removed
      expect(service.retrieveToken('token-1').isValid).toBe(false);
      expect(service.retrieveToken('token-2').isValid).toBe(false);
      expect(service.retrieveToken('token-3').isValid).toBe(true); // Different user
    });
  });

  describe('getUserTokenIds', () => {
    it('should return token IDs for a specific user', () => {
      const userId = 'user-123';
      const metadata = {
        userId,
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
      };

      service.storeToken('token-1', 'access-token-1', metadata);
      service.storeToken('token-2', 'access-token-2', metadata);
      service.storeToken('token-3', 'access-token-3', {
        ...metadata,
        userId: 'other-user',
      });

      const tokenIds = service.getUserTokenIds(userId);

      expect(tokenIds).toHaveLength(2);
      expect(tokenIds).toContain('token-1');
      expect(tokenIds).toContain('token-2');
      expect(tokenIds).not.toContain('token-3');
    });
  });

  describe('updateTokenExpiration', () => {
    it('should update token expiration', () => {
      const tokenId = 'test-token-id';
      const token = 'test-access-token';
      const metadata = {
        userId: 'user-123',
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
      };

      service.storeToken(tokenId, token, metadata);

      const newExpiration = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
      const updated = service.updateTokenExpiration(tokenId, newExpiration);

      expect(updated).toBe(true);

      const updatedMetadata = service.getTokenMetadata(tokenId);
      expect(updatedMetadata!.expiresAt).toEqual(newExpiration);
    });

    it('should return false for non-existent token', () => {
      const newExpiration = new Date(Date.now() + 60 * 60 * 1000);
      const updated = service.updateTokenExpiration(
        'non-existent-token',
        newExpiration,
      );

      expect(updated).toBe(false);
    });
  });

  describe('getStorageStats', () => {
    it('should return correct storage statistics', () => {
      const metadata1 = {
        userId: 'user-1',
        tokenType: 'access' as const,
        provider: 'google' as const,
        issuedAt: new Date(),
      };

      const metadata2 = {
        userId: 'user-2',
        tokenType: 'refresh' as const,
        provider: 'local' as const,
        issuedAt: new Date(),
      };

      service.storeToken('token-1', 'access-token-1', metadata1);
      service.storeToken('token-2', 'refresh-token-1', metadata2);

      const stats = service.getStorageStats();

      expect(stats.totalTokens).toBe(2);
      expect(stats.tokensByType.access).toBe(1);
      expect(stats.tokensByType.refresh).toBe(1);
      expect(stats.tokensByProvider.google).toBe(1);
      expect(stats.tokensByProvider.local).toBe(1);
    });
  });
});
