import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';
import { GoogleUserProfile } from './interfaces';

@Injectable()
export class GoogleTokenValidationService {
  private readonly logger = new Logger(GoogleTokenValidationService.name);
  private readonly oauth2Client: OAuth2Client;

  constructor(private configService: ConfigService) {
    const clientId = this.configService.get<string>('app.google.clientId');
    const clientSecret = this.configService.get<string>(
      'app.google.clientSecret',
    );
    const redirectUri = this.configService.get<string>(
      'app.google.redirectUri',
    );

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth credentials are not configured');
    }

    this.oauth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);
  }

  /**
   * Exchange authorization code for access token and get user profile
   */
  async validateAuthorizationCode(code: string): Promise<GoogleUserProfile> {
    try {
      // Exchange authorization code for tokens
      const { tokens } = await this.oauth2Client.getToken(code);

      if (!tokens.access_token) {
        throw new UnauthorizedException(
          'Failed to obtain access token from Google',
        );
      }

      // Set credentials for the client
      this.oauth2Client.setCredentials(tokens);

      // Get user profile information
      const userProfile = await this.getUserProfile(tokens.access_token);

      return userProfile;
    } catch (error) {
      this.logger.error('Failed to validate Google authorization code', error);
      throw new UnauthorizedException('Invalid Google authorization code');
    }
  }

  /**
   * Validate Google access token and get user profile
   */
  async validateAccessToken(accessToken: string): Promise<GoogleUserProfile> {
    try {
      // Verify the access token with Google
      const ticket = await this.oauth2Client.verifyIdToken({
        idToken: accessToken,
        audience: this.configService.get<string>('app.google.clientId'),
      });

      const payload = ticket.getPayload();
      if (!payload) {
        throw new UnauthorizedException('Invalid token payload');
      }

      return {
        id: payload.sub,
        email: payload.email || '',
        name: payload.name || '',
        picture: payload.picture,
        email_verified: payload.email_verified || false,
      };
    } catch (error) {
      this.logger.error('Failed to validate Google access token', error);
      throw new UnauthorizedException('Invalid Google access token');
    }
  }

  /**
   * Get user profile from Google using access token
   */
  private async getUserProfile(
    accessToken: string,
  ): Promise<GoogleUserProfile> {
    try {
      const response = await fetch(
        'https://www.googleapis.com/oauth2/v2/userinfo',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Google API error: ${response.status}`);
      }

      const profile = await response.json();

      return {
        id: profile.id,
        email: profile.email,
        name: profile.name,
        picture: profile.picture,
        email_verified: profile.verified_email || false,
      };
    } catch (error) {
      this.logger.error('Failed to fetch user profile from Google', error);
      throw new UnauthorizedException(
        'Failed to fetch user profile from Google',
      );
    }
  }

  /**
   * Generate OAuth authorization URL
   */
  generateAuthUrl(state: string): string {
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: ['email', 'profile'],
      state: state,
      prompt: 'consent',
    });
  }

  /**
   * Revoke Google OAuth tokens for a user
   * This should be called during logout for Google-authenticated users
   */
  async revokeGoogleTokens(accessToken?: string): Promise<void> {
    try {
      if (accessToken) {
        // Revoke the access token
        await this.oauth2Client.revokeToken(accessToken);
        this.logger.log('Successfully revoked Google access token');
      }
    } catch (error) {
      this.logger.warn('Failed to revoke Google tokens', error);
      // Don't throw error - logout should continue even if revocation fails
    }
  }

  /**
   * Check if a user was authenticated via Google OAuth
   * This can be determined by checking if they have a googleId
   */
  async isGoogleAuthenticatedUser(userId: string): Promise<boolean> {
    // This would need to be implemented by checking the user's authentication provider
    // For now, we'll assume any user with a googleId was Google-authenticated
    // The actual implementation would depend on how you store user auth provider info
    return false; // Placeholder - should be implemented based on your user model
  }
}
