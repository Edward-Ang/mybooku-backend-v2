import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BusinessService } from './business.service';
import { BusinessController } from './business.controller';
import { PublicBusinessController } from './public-business.controller';
import { BusinessUsersService } from './business-users.service';
import { BusinessPhotosService } from './business-photos.service';
import { BusinessPhotosController } from './business-photos.controller';
import { Business } from './entities/business.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { Service } from '../services/entities/service.entity';
import { Availability } from '../availability/entities/availability.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { BusinessPhoto } from './entities/business-photo.entity';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { CommonServicesModule } from '../common/services';
import { R2UploadService } from '../common/services/r2-upload.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Business,
      Booking,
      Service,
      Availability,
      SubAccount,
      BusinessPhoto,
    ]),
    forwardRef(() => SubscriptionsModule),
    CommonServicesModule,
  ],
  controllers: [BusinessController, PublicBusinessController, BusinessPhotosController],
  providers: [BusinessService, BusinessUsersService, BusinessPhotosService, R2UploadService],
  exports: [BusinessService, BusinessUsersService, BusinessPhotosService],
})
export class BusinessModule {}
