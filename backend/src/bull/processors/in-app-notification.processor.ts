import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import {
  IN_APP_NOTIFICATION_QUEUE,
  InAppJobData,
  InAppJobType,
} from '../queues/in-app-notification.queue';
import { InAppNotificationService } from '../../notifications/in-app-notification.service';

@Processor(IN_APP_NOTIFICATION_QUEUE, {
  concurrency: 10, // Process up to 10 jobs concurrently
  limiter: {
    max: 20, // Max 20 jobs
    duration: 1000, // per second
  },
})
export class InAppNotificationProcessor extends WorkerHost {
  private readonly logger = new Logger(InAppNotificationProcessor.name);

  constructor(
    private readonly inAppNotificationService: InAppNotificationService,
  ) {
    super();
  }

  async process(job: Job<InAppJobData>): Promise<any> {
    this.logger.log(
      `Processing in-app notification job ${job.id} of type ${job.data.type} (attempt ${job.attemptsMade + 1}/${job.opts.attempts})`,
    );

    try {
      switch (job.data.type) {
        case InAppJobType.CREATE_NOTIFICATION:
          if (!job.data.notification) {
            throw new Error('Notification data is required');
          }
          await this.inAppNotificationService.createNotification(
            job.data.notification,
          );
          break;

        case InAppJobType.BATCH_CREATE:
          if (!job.data.notifications || job.data.notifications.length === 0) {
            throw new Error('Notifications array is required and cannot be empty');
          }
          await Promise.all(
            job.data.notifications.map((notification) =>
              this.inAppNotificationService.createNotification(notification),
            ),
          );
          break;

        default:
          throw new Error(`Unknown in-app notification job type: ${job.data.type}`);
      }

      this.logger.log(
        `Successfully processed in-app notification job ${job.id} of type ${job.data.type}`,
      );

      return { success: true, jobId: job.id, type: job.data.type };
    } catch (error) {
      this.logger.error(
        `Failed to process in-app notification job ${job.id} of type ${job.data.type}:`,
        error.stack,
      );

      // If this is the last attempt, log it
      if (job.attemptsMade >= (job.opts.attempts || 1) - 1) {
        this.logger.error(
          `In-app notification job ${job.id} failed after ${job.opts.attempts} attempts`,
        );
      }

      throw error; // Re-throw to trigger retry
    }
  }
}
