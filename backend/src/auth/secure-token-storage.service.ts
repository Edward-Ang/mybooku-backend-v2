import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  createHash,
} from 'crypto';
import {
  TokenMetadata,
  StoredToken,
  TokenValidationResult,
} from './interfaces';

@Injectable()
export class SecureTokenStorageService {
  private readonly logger = new Logger(SecureTokenStorageService.name);
  private readonly tokenStorage = new Map<string, StoredToken>();
  private readonly encryptionKey: string;
  private readonly algorithm = 'aes-256-cbc';
  private readonly maxTokenAge = 24 * 60 * 60 * 1000; // 24 hours

  constructor(private configService: ConfigService) {
    // Derive encryption key from JWT secret (32 bytes for AES-256)
    const jwtSecret =
      this.configService.get<string>('app.jwt.secret') || 'fallback-secret';
    this.encryptionKey = createHash('sha256').update(jwtSecret).digest('hex');

    // Clean up expired tokens every hour
    setInterval(() => this.cleanupExpiredTokens(), 60 * 60 * 1000);
  }

  /**
   * Securely store a token with metadata
   */
  storeToken(tokenId: string, token: string, metadata: TokenMetadata): void {
    try {
      // Encrypt the token
      const encryptedToken = this.encryptToken(token);

      // Create hash for integrity verification
      const hash = this.createTokenHash(token, metadata);

      const storedToken: StoredToken = {
        encryptedToken,
        metadata: {
          ...metadata,
          issuedAt: new Date(),
        },
        hash,
      };

      this.tokenStorage.set(tokenId, storedToken);

      this.logger.debug(
        `Stored token for user ${metadata.userId}, type: ${metadata.tokenType}`,
      );
    } catch (error) {
      this.logger.error('Failed to store token', error);
      throw new Error('Token storage failed');
    }
  }

  /**
   * Retrieve and validate a stored token
   */
  retrieveToken(tokenId: string): TokenValidationResult {
    try {
      const storedToken = this.tokenStorage.get(tokenId);

      if (!storedToken) {
        return {
          isValid: false,
          error: 'Token not found',
        };
      }

      // Check if token has expired
      if (
        storedToken.metadata.expiresAt &&
        storedToken.metadata.expiresAt < new Date()
      ) {
        this.tokenStorage.delete(tokenId);
        return {
          isValid: false,
          error: 'Token has expired',
        };
      }

      // Check token age
      const tokenAge = Date.now() - storedToken.metadata.issuedAt.getTime();
      if (tokenAge > this.maxTokenAge) {
        this.tokenStorage.delete(tokenId);
        return {
          isValid: false,
          error: 'Token is too old',
        };
      }

      // Decrypt the token
      const decryptedToken = this.decryptToken(storedToken.encryptedToken);

      // Verify integrity
      const expectedHash = this.createTokenHash(
        decryptedToken,
        storedToken.metadata,
      );
      if (expectedHash !== storedToken.hash) {
        this.tokenStorage.delete(tokenId);
        this.logger.error(`Token integrity check failed for token ${tokenId}`);
        return {
          isValid: false,
          error: 'Token integrity check failed',
        };
      }

      return {
        isValid: true,
        token: decryptedToken,
        metadata: storedToken.metadata,
      };
    } catch (error) {
      this.logger.error('Failed to retrieve token', error);
      return {
        isValid: false,
        error: 'Token retrieval failed',
      };
    }
  }

  /**
   * Remove a token from storage
   */
  removeToken(tokenId: string): boolean {
    const deleted = this.tokenStorage.delete(tokenId);
    if (deleted) {
      this.logger.debug(`Removed token: ${tokenId}`);
    }
    return deleted;
  }

  /**
   * Remove all tokens for a specific user
   */
  removeUserTokens(userId: string): number {
    let removedCount = 0;

    for (const [tokenId, storedToken] of this.tokenStorage.entries()) {
      if (storedToken.metadata.userId === userId) {
        this.tokenStorage.delete(tokenId);
        removedCount++;
      }
    }

    if (removedCount > 0) {
      this.logger.debug(`Removed ${removedCount} tokens for user ${userId}`);
    }

    return removedCount;
  }

  /**
   * Update token expiration
   */
  updateTokenExpiration(tokenId: string, expiresAt: Date): boolean {
    const storedToken = this.tokenStorage.get(tokenId);

    if (!storedToken) {
      return false;
    }

    storedToken.metadata.expiresAt = expiresAt;
    this.tokenStorage.set(tokenId, storedToken);

    return true;
  }

  /**
   * Get token metadata without decrypting the token
   */
  getTokenMetadata(tokenId: string): TokenMetadata | null {
    const storedToken = this.tokenStorage.get(tokenId);
    return storedToken ? storedToken.metadata : null;
  }

  /**
   * List all token IDs for a user (for admin purposes)
   */
  getUserTokenIds(userId: string): string[] {
    const tokenIds: string[] = [];

    for (const [tokenId, storedToken] of this.tokenStorage.entries()) {
      if (storedToken.metadata.userId === userId) {
        tokenIds.push(tokenId);
      }
    }

    return tokenIds;
  }

  /**
   * Get storage statistics
   */
  getStorageStats(): {
    totalTokens: number;
    tokensByType: Record<string, number>;
    tokensByProvider: Record<string, number>;
  } {
    const stats = {
      totalTokens: this.tokenStorage.size,
      tokensByType: {} as Record<string, number>,
      tokensByProvider: {} as Record<string, number>,
    };

    for (const storedToken of this.tokenStorage.values()) {
      const { tokenType, provider } = storedToken.metadata;

      stats.tokensByType[tokenType] = (stats.tokensByType[tokenType] || 0) + 1;
      stats.tokensByProvider[provider] =
        (stats.tokensByProvider[provider] || 0) + 1;
    }

    return stats;
  }

  /**
   * Encrypt a token using AES encryption
   */
  private encryptToken(token: string): string {
    try {
      const iv = randomBytes(16);
      const key = Buffer.from(this.encryptionKey, 'hex');
      const cipher = createCipheriv(this.algorithm, key, iv);

      let encrypted = cipher.update(token, 'utf8', 'hex');
      encrypted += cipher.final('hex');

      return iv.toString('hex') + ':' + encrypted;
    } catch (error) {
      this.logger.error('Failed to encrypt token', error);
      throw new Error('Token encryption failed');
    }
  }

  /**
   * Decrypt a token using AES decryption
   */
  private decryptToken(encryptedToken: string): string {
    try {
      const [ivHex, encrypted] = encryptedToken.split(':');
      if (!ivHex || !encrypted) {
        throw new Error('Invalid encrypted token format');
      }

      const iv = Buffer.from(ivHex, 'hex');
      const key = Buffer.from(this.encryptionKey, 'hex');

      const decipher = createDecipheriv(this.algorithm, key, iv);

      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');

      return decrypted;
    } catch (error) {
      this.logger.error('Failed to decrypt token', error);
      throw new Error('Token decryption failed');
    }
  }

  /**
   * Create hash for token integrity verification
   */
  private createTokenHash(token: string, metadata: TokenMetadata): string {
    const data = JSON.stringify({
      token,
      userId: metadata.userId,
      tokenType: metadata.tokenType,
      provider: metadata.provider,
      issuedAt: metadata.issuedAt.toISOString(),
    });

    return createHash('sha256')
      .update(data + this.encryptionKey)
      .digest('hex');
  }

  /**
   * Clean up expired tokens
   */
  private cleanupExpiredTokens(): void {
    const now = new Date();
    let cleanedCount = 0;

    for (const [tokenId, storedToken] of this.tokenStorage.entries()) {
      const shouldRemove =
        (storedToken.metadata.expiresAt &&
          storedToken.metadata.expiresAt < now) ||
        now.getTime() - storedToken.metadata.issuedAt.getTime() >
          this.maxTokenAge;

      if (shouldRemove) {
        this.tokenStorage.delete(tokenId);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.logger.debug(`Cleaned up ${cleanedCount} expired tokens`);
    }
  }
}
