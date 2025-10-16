import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { GoogleTokenValidationService } from './google-token-validation.service';
import { OAuthStateService } from './oauth-state.service';
import { OAuthSecurityService } from './oauth-security.service';
import { OAuthErrorHandlerService } from './oauth-error-handler.service';
import { SecureTokenStorageService } from './secure-token-storage.service';
import { UsersModule } from '../users/users.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { Business } from '../business/entities/business.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalStrategy } from './strategies/local.strategy';
import { GoogleStrategy } from './strategies/google.strategy';

@Module({
  imports: [
    UsersModule,
    SubscriptionsModule,
    TypeOrmModule.forFeature([Business, SubAccount]),
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('app.jwt.secret'),
        signOptions: {
          expiresIn: configService.get<string>('app.jwt.expiresIn'),
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    GoogleTokenValidationService,
    OAuthStateService,
    OAuthSecurityService,
    OAuthErrorHandlerService,
    SecureTokenStorageService,
    JwtStrategy,
    LocalStrategy,
    GoogleStrategy,
  ],
  exports: [
    AuthService,
    OAuthStateService,
    OAuthSecurityService,
    SecureTokenStorageService,
  ],
})
export class AuthModule {}
