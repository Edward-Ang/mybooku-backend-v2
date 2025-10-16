import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomBytes, createHmac, timingSafeEqual } from 'crypto';
import { OAuthStateData, OAuthStateValidationResult } from './interfaces';

@Injectable()
export class OAuthStateService {
  private readonly logger = new Logger(OAuthStateService.name);
  private readonly oauthStates = new Map<string, OAuthStateData>();
  private readonly stateSecret: string;
  private readonly maxStateAge = 10 * 60 * 1000; // 10 minutes
  private readonly cleanupInterval = 5 * 60 * 1000; // 5 minutes

  constructor(private configService: ConfigService) {
    // Use JWT secret as base for state signing
    this.stateSecret =
      this.configService.get<string>('app.jwt.secret') || 'fallback-secret';

    // Start cleanup interval
    setInterval(() => this.cleanupExpiredStates(), this.cleanupInterval);
  }

  /**
   * Generate a secure OAuth state parameter with CSRF protection
   */
  generateState(
    mode: 'login' | 'signup' = 'login',
    redirectUrl: string = '/dashboard',
    clientIp?: string,
    userAgent?: string,
  ): { state: string; csrfToken: string } {
    const id = this.generateSecureRandomString(32);
    const nonce = this.generateSecureRandomString(16);
    const csrfToken = this.generateSecureRandomString(24);

    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.maxStateAge);

    // Create signed state parameter
    const statePayload = {
      id,
      timestamp: now.getTime(),
      nonce,
    };

    const state = this.signStatePayload(statePayload);

    // Store state data
    const stateData: OAuthStateData = {
      id,
      redirectUrl,
      mode,
      createdAt: now,
      expiresAt,
      nonce,
      csrfToken,
      clientIp,
      userAgent,
    };

    this.oauthStates.set(id, stateData);

    this.logger.debug(`Generated OAuth state: ${id} for mode: ${mode}`);

    return { state, csrfToken };
  }

  /**
   * Validate OAuth state parameter and return associated data
   */
  validateState(
    state: string,
    csrfToken?: string,
    clientIp?: string,
    userAgent?: string,
  ): OAuthStateValidationResult {
    try {
      // Parse and verify state signature
      const statePayload = this.verifyStatePayload(state);
      if (!statePayload) {
        return {
          isValid: false,
          error: 'Invalid state signature',
        };
      }

      // Get stored state data
      const stateData = this.oauthStates.get(statePayload.id);
      if (!stateData) {
        return {
          isValid: false,
          error: 'State not found or expired',
        };
      }

      // Check expiration
      if (stateData.expiresAt < new Date()) {
        this.oauthStates.delete(statePayload.id);
        return {
          isValid: false,
          error: 'State has expired',
        };
      }

      // Verify nonce matches
      if (stateData.nonce !== statePayload.nonce) {
        this.oauthStates.delete(statePayload.id);
        return {
          isValid: false,
          error: 'State nonce mismatch',
        };
      }

      // Verify CSRF token if provided
      if (csrfToken && !this.verifyCSRFToken(csrfToken, stateData.csrfToken)) {
        this.oauthStates.delete(statePayload.id);
        return {
          isValid: false,
          error: 'CSRF token mismatch',
        };
      }

      // Optional: Verify client IP and User-Agent for additional security
      if (clientIp && stateData.clientIp && stateData.clientIp !== clientIp) {
        this.logger.warn(
          `IP address mismatch for state ${statePayload.id}: expected ${stateData.clientIp}, got ${clientIp}`,
        );
        // Note: Not failing on IP mismatch as users might be behind NAT/proxy
      }

      if (
        userAgent &&
        stateData.userAgent &&
        stateData.userAgent !== userAgent
      ) {
        this.logger.warn(`User-Agent mismatch for state ${statePayload.id}`);
        // Note: Not failing on User-Agent mismatch as it can change
      }

      return {
        isValid: true,
        stateData,
      };
    } catch (error) {
      this.logger.error('Error validating OAuth state', error);
      return {
        isValid: false,
        error: 'State validation failed',
      };
    }
  }

  /**
   * Consume (remove) a valid state after successful use
   */
  consumeState(stateId: string): boolean {
    const deleted = this.oauthStates.delete(stateId);
    if (deleted) {
      this.logger.debug(`Consumed OAuth state: ${stateId}`);
    }
    return deleted;
  }

  /**
   * Get current number of active states (for monitoring)
   */
  getActiveStatesCount(): number {
    return this.oauthStates.size;
  }

  /**
   * Generate cryptographically secure random string
   */
  private generateSecureRandomString(length: number): string {
    return randomBytes(length).toString('hex');
  }

  /**
   * Sign state payload with HMAC
   */
  private signStatePayload(payload: any): string {
    const payloadString = JSON.stringify(payload);
    const payloadBase64 = Buffer.from(payloadString).toString('base64url');

    const signature = createHmac('sha256', this.stateSecret)
      .update(payloadBase64)
      .digest('base64url');

    return `${payloadBase64}.${signature}`;
  }

  /**
   * Verify state payload signature
   */
  private verifyStatePayload(state: string): any {
    try {
      const [payloadBase64, signature] = state.split('.');
      if (!payloadBase64 || !signature) {
        return null;
      }

      // Verify signature
      const expectedSignature = createHmac('sha256', this.stateSecret)
        .update(payloadBase64)
        .digest('base64url');

      if (!this.constantTimeCompare(signature, expectedSignature)) {
        return null;
      }

      // Parse payload
      const payloadString = Buffer.from(payloadBase64, 'base64url').toString();
      return JSON.parse(payloadString);
    } catch (error) {
      this.logger.error('Error verifying state payload', error);
      return null;
    }
  }

  /**
   * Verify CSRF token using constant-time comparison
   */
  private verifyCSRFToken(provided: string, expected: string): boolean {
    if (provided.length !== expected.length) {
      return false;
    }

    try {
      const providedBuffer = Buffer.from(provided, 'hex');
      const expectedBuffer = Buffer.from(expected, 'hex');
      return timingSafeEqual(providedBuffer, expectedBuffer);
    } catch (error) {
      return false;
    }
  }

  /**
   * Constant-time string comparison to prevent timing attacks
   */
  private constantTimeCompare(a: string, b: string): boolean {
    if (a.length !== b.length) {
      return false;
    }

    try {
      const bufferA = Buffer.from(a);
      const bufferB = Buffer.from(b);
      return timingSafeEqual(bufferA, bufferB);
    } catch (error) {
      return false;
    }
  }

  /**
   * Clean up expired OAuth states
   */
  private cleanupExpiredStates(): void {
    const now = new Date();
    let cleanedCount = 0;

    for (const [id, stateData] of this.oauthStates.entries()) {
      if (stateData.expiresAt < now) {
        this.oauthStates.delete(id);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.logger.debug(`Cleaned up ${cleanedCount} expired OAuth states`);
    }
  }
}
