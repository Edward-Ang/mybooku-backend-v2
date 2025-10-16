import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubAccountsService } from './sub-accounts.service';
import { SubAccountsController } from './sub-accounts.controller';
import { SubAccount } from './entities/sub-account.entity';
import { User } from '../users/entities/user.entity';
import { Business } from '../business/entities/business.entity';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([SubAccount, User, Business]),
    forwardRef(() => SubscriptionsModule),
  ],
  controllers: [SubAccountsController],
  providers: [SubAccountsService],
  exports: [SubAccountsService],
})
export class SubAccountsModule {}
