import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { BookingEmailContext } from '../../notifications/booking-email.service';
import { BookingEventData } from '../../notifications/interfaces';
import { NotificationType } from '../../notifications/enum';

export const BOOKING_QUEUE = 'booking';

export enum BookingJobType {
  // Booking lifecycle jobs
  BOOKING_CREATED = 'booking-created',
  BOOKING_CANCELLED = 'booking-cancelled',
  BOOKING_UPDATED = 'booking-updated',

  // Email jobs
  SEND_CONFIRMATION_EMAIL = 'send-confirmation-email',
  SEND_CANCELLATION_EMAIL = 'send-cancellation-email',

  // Notification jobs
  SEND_BOOKING_NOTIFICATION = 'send-booking-notification',
  SEND_CANCELLATION_NOTIFICATION = 'send-cancellation-notification',

  // Reminder jobs
  SCHEDULE_BOOKING_REMINDER = 'schedule-booking-reminder',
}

export interface BookingJobData {
  type: BookingJobType;
  emailContext?: BookingEmailContext;
  eventData?: BookingEventData;
  notificationType?: NotificationType;
  priority?: number;
}

@Injectable()
export class BookingQueue {
  constructor(
    @InjectQueue(BOOKING_QUEUE)
    private readonly queue: Queue<BookingJobData>,
  ) {}

  /**
   * Process booking confirmation (email + notification)
   */
  async processBookingConfirmation(
    emailContext: BookingEmailContext,
    eventData: BookingEventData,
    priority = 7,
  ): Promise<void> {
    // Queue confirmation email
    await this.queue.add(
      BookingJobType.SEND_CONFIRMATION_EMAIL,
      {
        type: BookingJobType.SEND_CONFIRMATION_EMAIL,
        emailContext,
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

    // Queue in-app notification
    await this.queue.add(
      BookingJobType.SEND_BOOKING_NOTIFICATION,
      {
        type: BookingJobType.SEND_BOOKING_NOTIFICATION,
        eventData,
        notificationType: NotificationType.BOOKING_CREATED,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    );
  }

  /**
   * Process booking cancellation (email + notification)
   */
  async processBookingCancellation(
    emailContext: BookingEmailContext,
    eventData: BookingEventData,
    priority = 7,
  ): Promise<void> {
    // Queue cancellation email
    await this.queue.add(
      BookingJobType.SEND_CANCELLATION_EMAIL,
      {
        type: BookingJobType.SEND_CANCELLATION_EMAIL,
        emailContext,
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

    // Queue cancellation notification
    await this.queue.add(
      BookingJobType.SEND_CANCELLATION_NOTIFICATION,
      {
        type: BookingJobType.SEND_CANCELLATION_NOTIFICATION,
        eventData,
        notificationType: NotificationType.BOOKING_CANCELLATION,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
      },
    );
  }

  /**
   * Schedule booking reminder
   */
  async scheduleBookingReminder(
    eventData: BookingEventData,
    scheduleAt: Date,
    priority = 5,
  ): Promise<void> {
    const delay = scheduleAt.getTime() - Date.now();

    await this.queue.add(
      BookingJobType.SCHEDULE_BOOKING_REMINDER,
      {
        type: BookingJobType.SCHEDULE_BOOKING_REMINDER,
        eventData,
        notificationType: NotificationType.BOOKING_REMINDER,
        priority,
      },
      {
        delay: Math.max(0, delay),
        priority,
        attempts: 2,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
      },
    );
  }

  /**
   * Send booking notification (for status updates, etc.)
   */
  async sendBookingNotification(
    eventData: BookingEventData,
    notificationType: NotificationType,
    priority = 5,
  ): Promise<void> {
    await this.queue.add(
      BookingJobType.SEND_BOOKING_NOTIFICATION,
      {
        type: BookingJobType.SEND_BOOKING_NOTIFICATION,
        eventData,
        notificationType,
        priority,
      },
      {
        priority,
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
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
   * Clean up old jobs
   */
  async cleanup(grace = 24 * 3600 * 1000): Promise<void> {
    await this.queue.clean(grace, 100, 'completed');
    await this.queue.clean(grace * 7, 100, 'failed');
  }
}
