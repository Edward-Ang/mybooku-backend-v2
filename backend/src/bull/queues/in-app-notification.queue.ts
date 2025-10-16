import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { CreateNotificationRequest } from '../../notifications/interfaces';
import { NotificationType } from '../../notifications/enum';

export const IN_APP_NOTIFICATION_QUEUE = 'in-app-notification';

export enum InAppJobType {
  CREATE_NOTIFICATION = 'create-notification',
  BATCH_CREATE = 'batch-create',
  MARK_AS_READ = 'mark-as-read',
}

export interface InAppJobData {
  type: InAppJobType;
  notification?: CreateNotificationRequest;
  notifications?: CreateNotificationRequest[];
  notificationId?: string;
  userId?: string;
  priority?: number;
}

@Injectable()
export class InAppNotificationQueue {
  constructor(
    @InjectQueue(IN_APP_NOTIFICATION_QUEUE)
    private readonly queue: Queue<InAppJobData>,
  ) {}

  /**
   * Add single notification creation to queue
   */
  async createNotification(
    notification: CreateNotificationRequest,
    priority = 3,
  ): Promise<void> {
    await this.queue.add(
      InAppJobType.CREATE_NOTIFICATION,
      {
        type: InAppJobType.CREATE_NOTIFICATION,
        notification,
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
   * Add batch notification creation to queue
   */
  async batchCreateNotifications(
    notifications: CreateNotificationRequest[],
    priority = 2,
  ): Promise<void> {
    await this.queue.add(
      InAppJobType.BATCH_CREATE,
      {
        type: InAppJobType.BATCH_CREATE,
        notifications,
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
