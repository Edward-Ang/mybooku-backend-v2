import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { BOOKING_QUEUE } from '../bull/queues/booking.queue';
import { BookingQueue } from '../bull/queues/booking.queue';
import { NotificationsBullModule } from '../notifications/notifications-bull.module';

/**
 * BullMQ module for booking queues and processors.
 * The processor is registered in the parent BookingsModule to access services.
 * Imports NotificationsBullModule to use specialized email and in-app notification queues.
 * Re-exports NotificationsBullModule so BookingsModule can access the queues.
 */
@Module({
  imports: [
    BullModule.registerQueue({
      name: BOOKING_QUEUE,
    }),
    NotificationsBullModule, // Import to access EmailNotificationQueue and InAppNotificationQueue
  ],
  providers: [BookingQueue],
  exports: [
    BookingQueue,
    NotificationsBullModule, // Re-export so BookingsModule can access queues
  ],
})
export class BookingsBullModule {}
