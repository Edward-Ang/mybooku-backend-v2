import {
  Injectable,
  ConflictException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { UsersService } from '../users/users.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto, GoogleOAuthConfigDto } from './dto/google-auth.dto';
import { GoogleTokenValidationService } from './google-token-validation.service';
import { GoogleUserProfile } from './interfaces';
import { OAuthStateService } from './oauth-state.service';
import { OAuthSecurityService } from './oauth-security.service';
import { OAuthErrorHandlerService } from './oauth-error-handler.service';
import { SecureTokenStorageService } from './secure-token-storage.service';
import { Business } from '../business/entities/business.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { PlanType } from '../subscriptions/enum';
import * as bcrypt from 'bcryptjs';
import { UserRole } from '../users/enum/user.enum';
import { randomBytes } from 'crypto';

@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private googleTokenValidationService: GoogleTokenValidationService,
    private oauthStateService: OAuthStateService,
    private oauthSecurityService: OAuthSecurityService,
    private oauthErrorHandler: OAuthErrorHandlerService,
    private secureTokenStorage: SecureTokenStorageService,
    private subscriptionsService: SubscriptionsService,
    @InjectRepository(Business)
    private businessRepository: Repository<Business>,
    @InjectRepository(SubAccount)
    private subAccountRepository: Repository<SubAccount>,
  ) {}

  async register(registerDto: RegisterDto) {
    // Check if user already exists
    const existingUser = await this.usersService.findUserByEmail(
      registerDto.email,
    );
    if (existingUser) {
      throw new ConflictException('User already exists');
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(registerDto.password, saltRounds);

    // Create user with hashed password and default role
    const user = await this.usersService.create({
      ...registerDto,
      role: registerDto.role || UserRole.OWNER,
      passwordHash,
    });

    // Create a Free subscription for the new user
    try {
      await this.subscriptionsService.createSubscription({
        userId: user.id,
        planType: PlanType.FREE,
        billingCycle: 'monthly',
      });
    } catch (error) {
      console.error('Failed to create default subscription for user:', error);
      // Don't fail registration if subscription creation fails
    }

    // Get user's plan type
    const planType = await this.getUserPlanType(user.id);

    // Generate JWT token with business context
    const payload = await this.createJwtPayload(user);
    const accessToken = this.jwtService.sign(payload);

    return {
      access_token: accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        planType,
      },
    };
  }

  async login(loginDto: LoginDto) {
    const user = await this.validateUser(loginDto.email, loginDto.password);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Get user's plan type
    const planType = await this.getUserPlanType(user.id);

    // Generate JWT token with business context
    const payload = await this.createJwtPayload(user);
    const accessToken = this.jwtService.sign(payload);

    return {
      access_token: accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        planType,
      },
    };
  }

  async validateUser(email: string, password: string): Promise<any> {
    const user = await this.usersService.findUserByEmail(email);
    if (
      user &&
      user.passwordHash &&
      (await bcrypt.compare(password, user.passwordHash))
    ) {
      const { passwordHash, ...result } = user;
      return result;
    }

    return null;
  }

  async logout(user: any, tokenId?: string) {
    try {
      const userId = user.sub || user.id;

      // Check if user was authenticated via Google and handle Google token revocation
      const userEntity = await this.usersService.findOne(userId);
      if (userEntity && userEntity.googleId) {
        try {
          // For Google-authenticated users, we should revoke their Google tokens
          // Note: We don't store Google access tokens, so we can't revoke them directly
          // But we can clear the Google ID association if needed
          await this.googleTokenValidationService.revokeGoogleTokens();
          console.log(`Attempted Google token revocation for user ${userId}`);
        } catch (googleError) {
          console.warn(
            'Failed to revoke Google tokens during logout:',
            googleError,
          );
          // Continue with logout even if Google revocation fails
        }
      }

      // Remove specific token if provided
      if (tokenId) {
        const removed = this.secureTokenStorage.removeToken(tokenId);
        if (!removed) {
          throw new UnauthorizedException('Invalid token ID');
        }
      } else {
        // Remove all tokens for the user
        const removedCount = this.secureTokenStorage.removeUserTokens(userId);
        console.log(`Removed ${removedCount} tokens for user logout`);
      }

      return {
        message: 'Logged out successfully',
        timestamp: new Date().toISOString(),
        googleTokenRevoked: userEntity?.googleId ? true : false,
      };
    } catch (error) {
      this.oauthErrorHandler.handleOAuthError(error, 'Logout');
    }
  }

  /**
   * Generate Google OAuth configuration for frontend with enhanced security
   */
  async getGoogleOAuthConfig(
    mode: 'login' | 'signup' = 'login',
    redirectUrl: string = '/dashboard',
    clientIp?: string,
    userAgent?: string,
  ): Promise<GoogleOAuthConfigDto & { csrfToken: string }> {
    try {
      // Validate security context
      const securityValidation =
        this.oauthSecurityService.validateSecurityContext({
          clientIp,
          userAgent,
          timestamp: new Date(),
        });

      if (!securityValidation.isValid) {
        this.oauthErrorHandler.handleSecurityValidationError(
          securityValidation.error!,
          securityValidation.riskLevel,
        );
      }

      const clientId = this.configService.get<string>('app.google.clientId');
      const redirectUri = this.configService.get<string>(
        'app.google.redirectUri',
      );

      if (!clientId || !redirectUri) {
        throw new BadRequestException('Google OAuth is not configured');
      }

      // Generate secure state with CSRF protection
      const { state, csrfToken } = this.oauthStateService.generateState(
        mode,
        redirectUrl,
        clientIp,
        userAgent,
      );

      return {
        clientId,
        redirectUri,
        scope: ['email', 'profile'],
        state,
        csrfToken,
      };
    } catch (error) {
      this.oauthErrorHandler.handleOAuthError(error, 'OAuth Config Generation');
    }
  }

  /**
   * Authenticate user with Google OAuth with enhanced security
   */
  async authenticateWithGoogle(
    googleAuthDto: GoogleAuthDto,
    clientIp?: string,
    userAgent?: string,
    csrfToken?: string,
  ) {
    const { code, state } = googleAuthDto;

    try {
      // Validate security context
      const securityValidation =
        this.oauthSecurityService.validateSecurityContext({
          clientIp,
          userAgent,
          timestamp: new Date(),
        });

      if (!securityValidation.isValid) {
        this.oauthErrorHandler.handleSecurityValidationError(
          securityValidation.error!,
          securityValidation.riskLevel,
        );
      }

      // Validate state parameter with enhanced security
      const stateValidation = this.oauthStateService.validateState(
        state,
        csrfToken,
        clientIp,
        userAgent,
      );

      if (!stateValidation.isValid) {
        this.oauthErrorHandler.handleStateValidationError(
          stateValidation.error!,
          state,
        );
      }

      const stateData = stateValidation.stateData!;

      // Validate authorization code and get user profile with retry logic
      let googleProfile: GoogleUserProfile;
      try {
        googleProfile =
          await this.googleTokenValidationService.validateAuthorizationCode(
            code,
          );
      } catch (tokenError) {
        // Handle token validation errors specifically
        if (
          tokenError.message?.includes('invalid_grant') ||
          tokenError.message?.includes('invalid_client') ||
          tokenError.response?.data?.error
        ) {
          this.oauthErrorHandler.handleTokenValidationError(
            tokenError,
            'access',
          );
        }
        // Handle network errors
        if (
          tokenError.code === 'ECONNREFUSED' ||
          tokenError.code === 'ETIMEDOUT' ||
          tokenError.code === 'ENOTFOUND'
        ) {
          this.oauthErrorHandler.handleNetworkError(
            tokenError,
            'Google Token Validation',
          );
        }
        throw tokenError;
      }

      // Validate required profile fields
      const requiredFields = ['id', 'email', 'name'];
      const missingFields = requiredFields.filter(
        (field) => !googleProfile[field],
      );
      if (missingFields.length > 0) {
        this.oauthErrorHandler.handleProfileValidationError(
          googleProfile,
          requiredFields,
        );
      }

      // Find or create user with proper conflict handling
      let user = await this.usersService.findUserByGoogleId(googleProfile.id);

      if (!user) {
        // Check if user exists with same email
        const existingUser = await this.usersService.findUserByEmail(
          googleProfile.email,
        );

        if (existingUser && stateData.mode === 'signup') {
          // Account conflict during signup
          this.oauthErrorHandler.handleAccountConflictError(
            googleProfile.email,
            'signup',
          );
        } else if (!existingUser && stateData.mode === 'login') {
          // No account found during login
          this.oauthErrorHandler.handleAccountConflictError(
            googleProfile.email,
            'login',
          );
        }

        if (existingUser) {
          // Link Google account to existing user
          try {
            user = await this.usersService.linkGoogleAccount(existingUser.id, {
              googleId: googleProfile.id,
              profilePicture: googleProfile.picture,
              emailVerified: googleProfile.email_verified,
            });
          } catch (linkError) {
            this.oauthErrorHandler.handleOAuthError(
              linkError,
              'Account Linking',
            );
          }
        } else {
          // Create new user from Google profile
          try {
            user = await this.usersService.createGoogleUser({
              googleId: googleProfile.id,
              email: googleProfile.email,
              name: googleProfile.name,
              profilePicture: googleProfile.picture,
              emailVerified: googleProfile.email_verified,
            });

            // Create a Free subscription for the new Google user
            try {
              await this.subscriptionsService.createSubscription({
                userId: user.id,
                planType: PlanType.FREE,
                billingCycle: 'monthly',
              });
            } catch (subscriptionError) {
              console.error(
                'Failed to create default subscription for Google user:',
                subscriptionError,
              );
              // Don't fail registration if subscription creation fails
            }
          } catch (createError) {
            this.oauthErrorHandler.handleOAuthError(
              createError,
              'User Creation',
            );
          }
        }
      }

      // Consume the used state
      this.oauthStateService.consumeState(stateData.id);

      // Get user's plan type
      const planType = await this.getUserPlanType(user.id);

      // Generate JWT token
      const payload = await this.createJwtPayload(user);
      const accessToken = this.jwtService.sign(payload);

      // Store token securely for session management
      const tokenId = randomBytes(16).toString('hex');
      this.secureTokenStorage.storeToken(tokenId, accessToken, {
        userId: user.id,
        tokenType: 'access',
        provider: 'google',
        issuedAt: new Date(),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
        scope: ['email', 'profile'],
        audience: 'mybooku-app',
      });

      return {
        access_token: accessToken,
        token_id: tokenId,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          planType,
        },
      };
    } catch (error) {
      // Handle Google OAuth specific errors
      if (error.response?.data?.error) {
        this.oauthErrorHandler.handleGoogleOAuthError(error);
      }

      // Handle network errors
      if (
        error.code === 'ECONNREFUSED' ||
        error.code === 'ETIMEDOUT' ||
        error.code === 'ENOTFOUND'
      ) {
        this.oauthErrorHandler.handleNetworkError(
          error,
          'Google Authentication',
        );
      }

      // Re-throw if it's already an OAuth error (including HttpException with OAuth error codes)
      if (
        error.code &&
        (error.code.startsWith('OAUTH_') ||
          error.code.startsWith('NETWORK_') ||
          error.code.startsWith('TOKEN_') ||
          error.code.startsWith('ACCOUNT_') ||
          error.code.startsWith('PROFILE_'))
      ) {
        throw error;
      }

      // Re-throw if it's already an HttpException with OAuth error response
      if (
        error.response &&
        error.response.error &&
        (error.response.error.startsWith('OAUTH_') ||
          error.response.error.startsWith('NETWORK_') ||
          error.response.error.startsWith('TOKEN_') ||
          error.response.error.startsWith('ACCOUNT_') ||
          error.response.error.startsWith('PROFILE_'))
      ) {
        throw error;
      }

      // Handle as generic OAuth error
      this.oauthErrorHandler.handleOAuthError(error, 'Google Authentication');
    }
  }

  /**
   * Validate Google user profile for existing authentication
   */
  async validateGoogleUser(profile: GoogleUserProfile): Promise<any> {
    let user = await this.usersService.findUserByGoogleId(profile.id);

    if (!user) {
      // Check if user exists with same email
      const existingUser = await this.usersService.findUserByEmail(
        profile.email,
      );

      if (existingUser) {
        // Link Google account to existing user
        user = await this.usersService.linkGoogleAccount(existingUser.id, {
          googleId: profile.id,
          profilePicture: profile.picture,
          emailVerified: profile.email_verified,
        });
      } else {
        // Create new user from Google profile
        user = await this.usersService.createGoogleUser({
          googleId: profile.id,
          email: profile.email,
          name: profile.name,
          profilePicture: profile.picture,
          emailVerified: profile.email_verified,
        });
      }
    }

    return user;
  }

  /**
   * Validate stored token
   */
  async validateStoredToken(tokenId: string): Promise<any> {
    const tokenValidation = this.secureTokenStorage.retrieveToken(tokenId);

    if (!tokenValidation.isValid) {
      throw new UnauthorizedException(tokenValidation.error || 'Invalid token');
    }

    return {
      token: tokenValidation.token,
      metadata: tokenValidation.metadata,
    };
  }

  /**
   * Get user's active sessions
   */
  async getUserSessions(userId: string): Promise<any[]> {
    const tokenIds = this.secureTokenStorage.getUserTokenIds(userId);

    return tokenIds.map((tokenId) => {
      const metadata = this.secureTokenStorage.getTokenMetadata(tokenId);
      return {
        tokenId,
        provider: metadata?.provider,
        issuedAt: metadata?.issuedAt,
        expiresAt: metadata?.expiresAt,
      };
    });
  }

  /**
   * Get user's current plan type
   */
  private async getUserPlanType(userId: string): Promise<string> {
    try {
      const subscription =
        await this.subscriptionsService.getCurrentSubscription(userId);
      return subscription?.plan?.planType || 'free';
    } catch (error) {
      console.error('Failed to get user plan type:', error);
      return 'free'; // Default to free plan if there's an error
    }
  }

  /**
   * Creates JWT payload with business context and hierarchical information
   */
  private async createJwtPayload(user: any): Promise<any> {
    const basePayload = {
      email: user.email,
      sub: user.id,
      role: user.role,
    };

    // Check if user is a sub-account
    const subAccount = await this.subAccountRepository.findOne({
      where: { userId: user.id },
      relations: ['business', 'parentAccount'],
    });

    if (subAccount) {
      // User is a sub-account (manager or staff)
      return {
        ...basePayload,
        businessId: subAccount.businessId,
        parentAccountId: subAccount.parentAccountId,
        isSubAccount: true,
      };
    }

    // Check if user is a business owner
    const business = await this.businessRepository.findOne({
      where: { ownerId: user.id },
    });

    if (business) {
      // User is a business owner
      return {
        ...basePayload,
        businessId: business.id,
        isSubAccount: false,
      };
    }

    // User has no business context (admin, customer, etc.)
    return {
      ...basePayload,
      isSubAccount: false,
    };
  }

  async getProfile(userId: string) {
    return this.usersService.findOne(userId);
  }
}
