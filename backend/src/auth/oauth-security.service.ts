import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { SecurityValidationResult, OAuthSecurityContext } from './interfaces';

@Injectable()
export class OAuthSecurityService {
  private readonly logger = new Logger(OAuthSecurityService.name);
  private readonly rateLimitMap = new Map<
    string,
    { count: number; resetTime: number }
  >();
  private readonly suspiciousIPs = new Set<string>();

  // Rate limiting configuration
  private readonly maxAttemptsPerIP = 10;
  private readonly rateLimitWindow = 15 * 60 * 1000; // 15 minutes
  private readonly suspiciousThreshold = 5;

  constructor(private configService: ConfigService) {
    // Clean up rate limit data every 5 minutes
    setInterval(() => this.cleanupRateLimitData(), 5 * 60 * 1000);
  }

  /**
   * Validate OAuth request security context
   */
  validateSecurityContext(
    context: OAuthSecurityContext,
  ): SecurityValidationResult {
    const validations = [
      this.validateRateLimit(context.clientIp),
      this.validateUserAgent(context.userAgent),
      this.validateReferer(context.referer),
      this.validateTimestamp(context.timestamp),
    ];

    const failedValidations = validations.filter((v) => !v.isValid);

    if (failedValidations.length > 0) {
      const errors = failedValidations.map((v) => v.error).join(', ');
      return {
        isValid: false,
        error: errors,
        riskLevel: this.calculateRiskLevel(failedValidations.length, context),
      };
    }

    return {
      isValid: true,
      riskLevel: 'low',
    };
  }

  /**
   * Check rate limiting for IP address
   */
  private validateRateLimit(clientIp?: string): SecurityValidationResult {
    if (!clientIp) {
      return { isValid: true };
    }

    const now = Date.now();
    const rateLimitData = this.rateLimitMap.get(clientIp);

    if (!rateLimitData || now > rateLimitData.resetTime) {
      // Reset or initialize rate limit
      this.rateLimitMap.set(clientIp, {
        count: 1,
        resetTime: now + this.rateLimitWindow,
      });
      return { isValid: true };
    }

    rateLimitData.count++;

    if (rateLimitData.count > this.maxAttemptsPerIP) {
      this.suspiciousIPs.add(clientIp);
      this.logger.warn(`Rate limit exceeded for IP: ${clientIp}`);

      return {
        isValid: false,
        error: 'Rate limit exceeded',
      };
    }

    if (rateLimitData.count > this.suspiciousThreshold) {
      this.logger.warn(`Suspicious activity detected for IP: ${clientIp}`);
    }

    return { isValid: true };
  }

  /**
   * Validate User-Agent header
   */
  private validateUserAgent(userAgent?: string): SecurityValidationResult {
    if (!userAgent) {
      return {
        isValid: false,
        error: 'Missing User-Agent header',
      };
    }

    // Check for suspicious patterns
    const suspiciousPatterns = [
      /bot/i,
      /crawler/i,
      /spider/i,
      /scraper/i,
      /curl/i,
      /wget/i,
      /python/i,
      /java/i,
    ];

    const isSuspicious = suspiciousPatterns.some((pattern) =>
      pattern.test(userAgent),
    );

    if (isSuspicious) {
      this.logger.warn(`Suspicious User-Agent detected: ${userAgent}`);
      return {
        isValid: false,
        error: 'Suspicious User-Agent detected',
      };
    }

    // Check minimum length
    if (userAgent.length < 10) {
      return {
        isValid: false,
        error: 'Invalid User-Agent format',
      };
    }

    return { isValid: true };
  }

  /**
   * Validate Referer header
   */
  private validateReferer(referer?: string): SecurityValidationResult {
    if (!referer) {
      // Referer is optional but recommended
      return { isValid: true };
    }

    try {
      const refererUrl = new URL(referer);
      const allowedOrigins = [
        'http://localhost:3000',
        'https://localhost:3000',
        this.configService.get<string>('app.frontendUrl'),
      ].filter(Boolean);

      const isAllowedOrigin = allowedOrigins.some(
        (origin) => refererUrl.origin === origin,
      );

      if (!isAllowedOrigin) {
        this.logger.warn(`Invalid referer origin: ${refererUrl.origin}`);
        return {
          isValid: false,
          error: 'Invalid referer origin',
        };
      }

      return { isValid: true };
    } catch (error) {
      return {
        isValid: false,
        error: 'Invalid referer format',
      };
    }
  }

  /**
   * Validate request timestamp
   */
  private validateTimestamp(timestamp: Date): SecurityValidationResult {
    const now = new Date();
    const timeDiff = Math.abs(now.getTime() - timestamp.getTime());
    const maxTimeDiff = 5 * 60 * 1000; // 5 minutes

    if (timeDiff > maxTimeDiff) {
      return {
        isValid: false,
        error: 'Request timestamp too old',
      };
    }

    return { isValid: true };
  }

  /**
   * Calculate risk level based on failed validations
   */
  private calculateRiskLevel(
    failedCount: number,
    context: OAuthSecurityContext,
  ): 'low' | 'medium' | 'high' {
    if (failedCount >= 3) return 'high';
    if (failedCount >= 2) return 'medium';

    // Check if IP is in suspicious list
    if (context.clientIp && this.suspiciousIPs.has(context.clientIp)) {
      return 'medium';
    }

    return 'low';
  }

  /**
   * Generate secure nonce for additional protection
   */
  generateNonce(): string {
    return randomBytes(16).toString('base64url');
  }

  /**
   * Generate code verifier for PKCE
   */
  generateCodeVerifier(): string {
    return randomBytes(32).toString('base64url');
  }

  /**
   * Generate code challenge from verifier for PKCE
   */
  generateCodeChallenge(verifier: string): string {
    return createHash('sha256').update(verifier).digest('base64url');
  }

  /**
   * Verify code verifier against challenge for PKCE
   */
  verifyCodeChallenge(verifier: string, challenge: string): boolean {
    const computedChallenge = this.generateCodeChallenge(verifier);
    return computedChallenge === challenge;
  }

  /**
   * Check if IP is marked as suspicious
   */
  isSuspiciousIP(ip: string): boolean {
    return this.suspiciousIPs.has(ip);
  }

  /**
   * Mark IP as suspicious
   */
  markIPAsSuspicious(ip: string): void {
    this.suspiciousIPs.add(ip);
    this.logger.warn(`Marked IP as suspicious: ${ip}`);
  }

  /**
   * Clear suspicious IP (for admin use)
   */
  clearSuspiciousIP(ip: string): void {
    this.suspiciousIPs.delete(ip);
    this.logger.log(`Cleared suspicious IP: ${ip}`);
  }

  /**
   * Get current rate limit status for IP
   */
  getRateLimitStatus(
    ip: string,
  ): { count: number; remaining: number; resetTime: number } | null {
    const rateLimitData = this.rateLimitMap.get(ip);
    if (!rateLimitData) {
      return null;
    }

    return {
      count: rateLimitData.count,
      remaining: Math.max(0, this.maxAttemptsPerIP - rateLimitData.count),
      resetTime: rateLimitData.resetTime,
    };
  }

  /**
   * Clean up expired rate limit data
   */
  private cleanupRateLimitData(): void {
    const now = Date.now();
    let cleanedCount = 0;

    for (const [ip, data] of this.rateLimitMap.entries()) {
      if (now > data.resetTime) {
        this.rateLimitMap.delete(ip);
        cleanedCount++;
      }
    }

    if (cleanedCount > 0) {
      this.logger.debug(
        `Cleaned up ${cleanedCount} expired rate limit entries`,
      );
    }
  }
}
