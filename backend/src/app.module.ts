import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ScheduleModule as NestScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { BusinessModule } from './business/business.module';
import { ServicesModule } from './services/services.module';
import { AvailabilityModule } from './availability/availability.module';
import { BookingsModule } from './bookings/bookings.module';
import { SubAccountsModule } from './sub-accounts/sub-accounts.module';
import { ScheduleModule } from './schedule/schedule.module';
import { NotificationsModule } from './notifications/notifications.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { StripeModule } from './stripe/stripe.module';
import { CommonServicesModule } from './common/services/common-services.module';
import { RedisModule } from './redis/redis.module';
import { BullConfigModule } from './bull/bull.module';
import appConfig from 'config/app.config';
import databaseConfig from 'config/database.config';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [appConfig] }), // loads .env
    NestScheduleModule.forRoot(),
    RedisModule,
    BullConfigModule,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule.forFeature(databaseConfig)],
      useFactory: (configService: ConfigService) => ({
        type: configService.get<'postgres'>('database.dialect'),
        host: configService.get<string>('database.host'),
        port: configService.get<number>('database.port'),
        username: configService.get<string>('database.username'),
        password: configService.get<string>('database.password'),
        database: configService.get<string>('database.name'),
        timezone: 'Z',
        autoLoadEntities: true,
        synchronize: configService.get<boolean>('database.sync'), // set true only for quick dev prototypes
      }),
      inject: [ConfigService],
    }),
    CommonServicesModule,
    UsersModule,
    AuthModule,
    BusinessModule,
    ServicesModule,
    AvailabilityModule,
    BookingsModule,
    SubAccountsModule,
    ScheduleModule,
    NotificationsModule,
    SubscriptionsModule,
    StripeModule,
  ],
})
export class AppModule {}
