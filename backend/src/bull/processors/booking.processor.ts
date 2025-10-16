import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  BOOKING_QUEUE,
  BookingJobData,
  BookingJobType,
} from '../queues/booking.queue';
import { EmailNotificationQueue } from '../queues/email-notification.queue';
import { InAppNotificationQueue } from '../queues/in-app-notification.queue';
import { BookingNotificationService } from '../../notifications/booking-notification.service';

@Processor(BOOKING_QUEUE, {
  concurrency: 5, // Process up to 5 booking jobs concurrently
  limiter: {
    max: 10, // Max 10 jobs
    duration: 1000, // per second
  },
})
export class BookingProcessor extends WorkerHost {
  private readonly logger = new Logger(BookingProcessor.name);

  constructor(
    private readonly emailNotificationQueue: EmailNotificationQueue,
    private readonly inAppNotificationQueue: InAppNotificationQueue,
    private readonly bookingNotificationService: BookingNotificationService,
  ) {
    super();
  }

  async process(job: Job<BookingJobData>): Promise<any> {
    this.logger.log(
      `Processing booking job ${job.id} of type ${job.data.type} (attempt ${job.attemptsMade + 1}/${job.opts.attempts})`,
    );

    try {
      switch (job.data.type) {
        case BookingJobType.SEND_CONFIRMATION_EMAIL:
          if (!job.data.emailContext) {
            throw new Error('Email context is required for confirmation email');
          }
          // Delegate to EmailNotificationQueue
          await this.emailNotificationQueue.sendBookingConfirmation(
            job.data.emailContext,
            job.data.priority || 5,
          );
          break;

        case BookingJobType.SEND_CANCELLATION_EMAIL:
          if (!job.data.emailContext) {
            throw new Error('Email context is required for cancellation email');
          }
          // Delegate to EmailNotificationQueue
          await this.emailNotificationQueue.sendBookingCancellation(
            job.data.emailContext,
            job.data.priority || 5,
          );
          break;

        case BookingJobType.SEND_BOOKING_NOTIFICATION:
          if (!job.data.eventData) {
            throw new Error('Event data is required for notification');
          }
          // Use BookingNotificationService to notify all business users
          await this.bookingNotificationService.notifyBusinessUsers(
            job.data.eventData,
            job.data.notificationType!,
          );
          break;

        case BookingJobType.SEND_CANCELLATION_NOTIFICATION:
          if (!job.data.eventData) {
            throw new Error('Event data is required for cancellation notification');
          }
          // Use BookingNotificationService to notify all business users
          await this.bookingNotificationService.notifyBusinessUsers(
            job.data.eventData,
            job.data.notificationType!,
          );
          break;

        case BookingJobType.SCHEDULE_BOOKING_REMINDER:
          if (!job.data.eventData) {
            throw new Error('Event data is required for booking reminder');
          }
          // Use BookingNotificationService to notify all business users
          await this.bookingNotificationService.notifyBusinessUsers(
            job.data.eventData,
            job.data.notificationType!,
          );
          break;

        default:
          throw new Error(`Unknown booking job type: ${job.data.type}`);
      }

      this.logger.log(
        `Successfully processed booking job ${job.id} of type ${job.data.type}`,
      );

      return { success: true, jobId: job.id, type: job.data.type };
    } catch (error) {
      this.logger.error(
        `Failed to process booking job ${job.id} of type ${job.data.type}:`,
        error.stack,
      );

      // If this is the last attempt, log it
      if (job.attemptsMade >= (job.opts.attempts || 1) - 1) {
        this.logger.error(
          `Booking job ${job.id} failed after ${job.opts.attempts} attempts`,
        );
      }

      throw error; // Re-throw to trigger retry
    }
  }

}
