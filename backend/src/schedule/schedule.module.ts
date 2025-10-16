import { Module, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleService } from './schedule.service';
import { ScheduleController } from './schedule.controller';
import { Service } from '../services/entities/service.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { Availability } from '../availability/entities/availability.entity';
import { Business } from '../business/entities/business.entity';
import { CommonServicesModule } from '../common/services/common-services.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TimeZoneValidationMiddleware } from '../common/middleware/timezone-validation.middleware';

@Module({
  imports: [
    TypeOrmModule.forFeature([Service, Booking, Availability, Business]),
    CommonServicesModule,
    NotificationsModule,
  ],
  controllers: [ScheduleController],
  providers: [ScheduleService, TimeZoneValidationMiddleware],
  exports: [ScheduleService],
})
export class ScheduleModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(TimeZoneValidationMiddleware).forRoutes(
      {
        path: 'business/*/schedule/services/*/slots',
        method: RequestMethod.GET,
      },
      {
        path: 'business/*/schedule/services/*/available-slots',
        method: RequestMethod.GET,
      },
      { path: 'business/*/schedule/bookings', method: RequestMethod.POST },
    );
  }
}
