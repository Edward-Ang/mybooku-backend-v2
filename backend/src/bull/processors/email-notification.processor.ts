import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  EMAIL_NOTIFICATION_QUEUE,
  EmailJobData,
  EmailJobType,
} from '../queues/email-notification.queue';
import { BookingEmailService } from '../../notifications/booking-email.service';

@Processor(EMAIL_NOTIFICATION_QUEUE, {
  concurrency: 5, // Process up to 5 jobs concurrently
  limiter: {
    max: 10, // Max 10 jobs
    duration: 1000, // per second (rate limiting)
  },
})
export class EmailNotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(EmailNotificationProcessor.name);

  constructor(private readonly bookingEmailService: BookingEmailService) {
    super();
  }

  async process(job: Job<EmailJobData>): Promise<any> {
    this.logger.log(
      `Processing email job ${job.id} of type ${job.data.type} (attempt ${job.attemptsMade + 1}/${job.opts.attempts})`,
    );

    try {
      switch (job.data.type) {
        case EmailJobType.BOOKING_CONFIRMATION:
          await this.bookingEmailService.sendBookingConfirmationEmail(
            job.data.context,
          );
          break;

        case EmailJobType.BOOKING_CANCELLATION:
          await this.bookingEmailService.sendBookingCancellationEmail(
            job.data.context,
          );
          break;

        case EmailJobType.BOOKING_REMINDER:
          // For now, use confirmation template for reminders
          // TODO: Create a separate reminder email template
          await this.bookingEmailService.sendBookingConfirmationEmail(
            job.data.context,
          );
          break;

        default:
          throw new Error(`Unknown email job type: ${job.data.type}`);
      }

      this.logger.log(
        `Successfully processed email job ${job.id} of type ${job.data.type}`,
      );

      return { success: true, jobId: job.id, type: job.data.type };
    } catch (error) {
      this.logger.error(
        `Failed to process email job ${job.id} of type ${job.data.type}:`,
        error.stack,
      );

      // If this is the last attempt, log it
      if (job.attemptsMade >= (job.opts.attempts || 1) - 1) {
        this.logger.error(
          `Email job ${job.id} failed after ${job.opts.attempts} attempts`,
        );
      }

      throw error; // Re-throw to trigger retry
    }
  }
}
