import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InAppNotification } from './entities';
import { WeekFilterService } from '../common/services/week-filter.service';
import { CleanupStats } from './interfaces';

/**
 * NotificationCleanupService - Handles automatic cleanup of old notifications
 * Removes notifications older than the current week to maintain performance
 */
@Injectable()
export class NotificationCleanupService {
  private readonly logger = new Logger(NotificationCleanupService.name);

  constructor(
    @InjectRepository(InAppNotification)
    private readonly notificationRepository: Repository<InAppNotification>,
    private readonly weekFilterService: WeekFilterService,
  ) {}

  /**
   * Automatic cleanup job that runs every Monday at 2 AM
   * Removes all notifications older than the current week
   */
  @Cron(CronExpression.EVERY_WEEK, {
    name: 'notification-cleanup',
    timeZone: 'UTC',
  })
  async automaticCleanup(): Promise<CleanupStats> {
    this.logger.log('Starting automatic notification cleanup...');

    try {
      const stats = await this.cleanupOldNotifications();

      this.logger.log(
        `Cleanup completed successfully. Deleted ${stats.deletedCount} notifications older than ${stats.weekStartDate.toISOString()}`,
      );

      return stats;
    } catch (error) {
      this.logger.error('Failed to cleanup old notifications', error);
      throw error;
    }
  }

  /**
   * Manual cleanup method that can be called programmatically
   * Removes all notifications older than the current week
   */
  async cleanupOldNotifications(): Promise<CleanupStats> {
    const { startDate } = this.weekFilterService.getCurrentWeek();

    this.logger.debug(
      `Cleaning up notifications older than ${startDate.toISOString()}`,
    );

    const result = await this.notificationRepository.delete({
      createdAt: LessThan(startDate),
    });

    const stats: CleanupStats = {
      deletedCount: result.affected || 0,
      cleanupDate: new Date(),
      weekStartDate: startDate,
    };

    return stats;
  }

  /**
   * Cleanup notifications older than a specific date
   */
  async cleanupNotificationsOlderThan(date: Date): Promise<CleanupStats> {
    this.logger.debug(
      `Cleaning up notifications older than ${date.toISOString()}`,
    );

    const result = await this.notificationRepository.delete({
      createdAt: LessThan(date),
    });

    const stats: CleanupStats = {
      deletedCount: result.affected || 0,
      cleanupDate: new Date(),
      weekStartDate: date,
    };

    return stats;
  }

  /**
   * Cleanup notifications for a specific business older than current week
   */
  async cleanupBusinessNotifications(
    businessId: string,
  ): Promise<CleanupStats> {
    const { startDate } = this.weekFilterService.getCurrentWeek();

    this.logger.debug(
      `Cleaning up notifications for business ${businessId} older than ${startDate.toISOString()}`,
    );

    const result = await this.notificationRepository.delete({
      businessId,
      createdAt: LessThan(startDate),
    });

    const stats: CleanupStats = {
      deletedCount: result.affected || 0,
      cleanupDate: new Date(),
      weekStartDate: startDate,
    };

    return stats;
  }

  /**
   * Get count of notifications that would be deleted in cleanup
   */
  async getCleanupPreview(): Promise<{ count: number; weekStartDate: Date }> {
    const { startDate } = this.weekFilterService.getCurrentWeek();

    const count = await this.notificationRepository.count({
      where: {
        createdAt: LessThan(startDate),
      },
    });

    return {
      count,
      weekStartDate: startDate,
    };
  }

  /**
   * Get cleanup statistics for monitoring
   */
  async getCleanupStats(): Promise<{
    totalNotifications: number;
    currentWeekNotifications: number;
    oldNotifications: number;
    weekStartDate: Date;
  }> {
    const { startDate } = this.weekFilterService.getCurrentWeek();

    const [totalNotifications, oldNotifications] = await Promise.all([
      this.notificationRepository.count(),
      this.notificationRepository.count({
        where: {
          createdAt: LessThan(startDate),
        },
      }),
    ]);

    const currentWeekNotifications = totalNotifications - oldNotifications;

    return {
      totalNotifications,
      currentWeekNotifications,
      oldNotifications,
      weekStartDate: startDate,
    };
  }

  /**
   * Force cleanup for testing purposes (removes all notifications)
   */
  async forceCleanupAll(): Promise<CleanupStats> {
    this.logger.warn('Force cleanup requested - removing ALL notifications');

    const result = await this.notificationRepository.delete({});

    const stats: CleanupStats = {
      deletedCount: result.affected || 0,
      cleanupDate: new Date(),
      weekStartDate: new Date(),
    };

    return stats;
  }
}
