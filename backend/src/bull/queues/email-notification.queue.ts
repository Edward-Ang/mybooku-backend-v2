import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { BookingEmailContext } from '../../notifications/booking-email.service';

export const EMAIL_NOTIFICATION_QUEUE = 'email-notification';

export enum EmailJobType {
  // Booking emails
  BOOKING_CONFIRMATION = 'booking-confirmation',
  BOOKING_CANCELLATION = 'booking-cancellation',
  BOOKING_REMINDER = 'booking-reminder',

  // Payment emails
  PAYMENT_FAILURE = 'payment-failure',
  CARD_EXPIRING = 'card-expiring',
  PAYMENT_RECOVERED = 'payment-recovered',

  // User emails
  WELCOME_EMAIL = 'welcome-email',
}

export interface EmailJobData {
  type: EmailJobType;
  context: BookingEmailContext | any;
  priority?: number;
}

@Injectable()
export class EmailNotificationQueue {
  constructor(
    @InjectQueue(EMAIL_NOTIFICATION_QUEUE)
    private readonly queue: Queue<EmailJobData>,
  ) {}

  /**
   * Add booking confirmation email to queue
   */
  async sendBookingConfirmation(
    context: BookingEmailContext,
    priority = 5,
  ): Promise<void> {
    await this.queue.add(
      EmailJobType.BOOKING_CONFIRMATION,
      {
        type: EmailJobType.BOOKING_CONFIRMATION,
        context,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    );
  }

  /**
   * Add booking cancellation email to queue
   */
  async sendBookingCancellation(
    context: BookingEmailContext,
    priority = 5,
  ): Promise<void> {
    await this.queue.add(
      EmailJobType.BOOKING_CANCELLATION,
      {
        type: EmailJobType.BOOKING_CANCELLATION,
        context,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    );
  }

  /**
   * Add booking reminder email to queue (scheduled)
   */
  async sendBookingReminder(
    context: BookingEmailContext,
    scheduleAt: Date,
    priority = 3,
  ): Promise<void> {
    const delay = scheduleAt.getTime() - Date.now();

    await this.queue.add(
      EmailJobType.BOOKING_REMINDER,
      {
        type: EmailJobType.BOOKING_REMINDER,
        context,
        priority,
      },
      {
        delay: Math.max(0, delay),
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    );
  }

  /**
   * Get queue statistics
   */
  async getQueueStats() {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
      this.queue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + completed + failed + delayed,
    };
  }

  /**
   * Add payment failure email to queue
   */
  async sendPaymentFailure(
    emailData: any,
    priority = 7,
  ): Promise<void> {
    await this.queue.add(
      EmailJobType.PAYMENT_FAILURE,
      {
        type: EmailJobType.PAYMENT_FAILURE,
        context: emailData,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    );
  }

  /**
   * Add card expiring email to queue
   */
  async sendCardExpiring(
    emailData: any,
    priority = 5,
  ): Promise<void> {
    await this.queue.add(
      EmailJobType.CARD_EXPIRING,
      {
        type: EmailJobType.CARD_EXPIRING,
        context: emailData,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    );
  }

  /**
   * Add payment recovered email to queue
   */
  async sendPaymentRecovered(
    emailData: any,
    priority = 6,
  ): Promise<void> {
    await this.queue.add(
      EmailJobType.PAYMENT_RECOVERED,
      {
        type: EmailJobType.PAYMENT_RECOVERED,
        context: emailData,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    );
  }

  /**
   * Clean up old jobs
   */
  async cleanup(grace = 24 * 3600 * 1000): Promise<void> {
    await this.queue.clean(grace, 100, 'completed');
    await this.queue.clean(grace * 7, 100, 'failed');
  }
}
