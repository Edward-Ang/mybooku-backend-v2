import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Get,
  Ip,
  Headers,
  Query,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { GoogleAuthDto } from './dto/google-auth.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @UseGuards(LocalAuthGuard)
  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  async logout(@Request() req, @Body('tokenId') tokenId?: string) {
    return this.authService.logout(req.user, tokenId);
  }

  @UseGuards(JwtAuthGuard)
  @Get('sessions')
  async getUserSessions(@Request() req) {
    return this.authService.getUserSessions(req.user.sub || req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @Post('validate-token')
  async validateToken(@Body('tokenId') tokenId: string) {
    return this.authService.validateStoredToken(tokenId);
  }

  @UseGuards(JwtAuthGuard)
  @Post('logout/validate')
  async validateLogout(@Request() req) {
    const userId = req.user.sub || req.user.id;
    const remainingTokens = await this.authService.getUserSessions(userId);

    return {
      userId,
      remainingTokens: remainingTokens.length,
      tokens: remainingTokens,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('google/config')
  async getGoogleOAuthConfig(
    @Query('mode') mode: 'login' | 'signup' = 'login',
    @Query('redirect') redirectUrl: string = '/dashboard',
    @Ip() clientIp: string,
    @Headers('user-agent') userAgent: string,
  ) {
    return this.authService.getGoogleOAuthConfig(
      mode,
      redirectUrl,
      clientIp,
      userAgent,
    );
  }

  @Post('google')
  async authenticateWithGoogle(
    @Body() googleAuthDto: GoogleAuthDto,
    @Ip() clientIp: string,
    @Headers('user-agent') userAgent: string,
    @Headers('x-csrf-token') csrfToken: string,
  ) {
    try {
      return await this.authService.authenticateWithGoogle(
        googleAuthDto,
        clientIp,
        userAgent,
        csrfToken,
      );
    } catch (error) {
      // If it's an OAuth error with structured response, enhance it for frontend
      if (error.response && error.response.error) {
        const enhancedResponse = {
          ...error.response,
          timestamp: new Date().toISOString(),
          path: '/auth/google',
          method: 'POST',
        };

        // Add retry information if available
        if (error.response.canRetry !== undefined) {
          enhancedResponse.canRetry = error.response.canRetry;
        }
        if (error.response.retryAfter !== undefined) {
          enhancedResponse.retryAfter = error.response.retryAfter;
        }

        throw { ...error, response: enhancedResponse };
      }

      // Re-throw original error if not OAuth-specific
      throw error;
    }
  }

  @UseGuards(JwtAuthGuard)
  @Get('profile')
  async getProfile(@Request() req) {
    return this.authService.getProfile(req.user.userId || req.user.sub);
  }
}
