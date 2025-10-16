import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { StripeController } from './stripe.controller';
import { StripeService } from './stripe.service';
import { StripeWebhookService } from './stripe-webhook.service';
import { StripeCustomer, PaymentMethod } from './entities';
import { User } from '../users/entities/user.entity';
import { UserSubscription, Invoice } from '../subscriptions/entities';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StripeCustomer,
      PaymentMethod,
      User,
      UserSubscription,
      Invoice,
    ]),
    ConfigModule,
    forwardRef(() => SubscriptionsModule),
  ],
  controllers: [StripeController],
  providers: [
    StripeService,
    StripeWebhookService,
  ],
  exports: [
    StripeService,
    StripeWebhookService,
  ],
})
export class StripeModule {}