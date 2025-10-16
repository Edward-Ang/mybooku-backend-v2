import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, FindOptionsWhere } from 'typeorm';
import {
  InAppNotification,
  UserNotificationPreferences,
  InAppNotificationPreferences,
} from './entities';
import {
  WeekFilterService,
  WeekRange,
} from '../common/services/week-filter.service';
import {
  CreateNotificationRequest,
  NotificationResponse,
  NotificationFilters,
} from './interfaces';

@Injectable()
export class InAppNotificationService {
  constructor(
    @InjectRepository(InAppNotification)
    private readonly notificationRepository: Repository<InAppNotification>,
    @InjectRepository(UserNotificationPreferences)
    private readonly preferencesRepository: Repository<UserNotificationPreferences>,
    private readonly weekFilterService: WeekFilterService,
  ) {}

  /**
   * Create a new in-app notification
   * Note: userId is optional to support guest booking notifications
   */
  async createNotification(
    request: CreateNotificationRequest,
  ): Promise<InAppNotification> {
    if (
      !request.businessId ||
      !request.type ||
      !request.title ||
      !request.message
    ) {
      throw new BadRequestException(
        'Missing required fields: businessId, type, title, message',
      );
    }

    const notification = this.notificationRepository.create({
      businessId: request.businessId,
      userId: request.userId, // Can be undefined for guest bookings
      type: request.type,
      title: request.title,
      message: request.message,
      data: request.data,
      bookingId: request.bookingId,
      customerId: request.customerId,
      read: false,
    });

    console.log(notification);

    return await this.notificationRepository.save(notification);
  }

  /**
   * Get notifications with filtering and pagination
   */
  async getNotifications(
    filters: NotificationFilters,
  ): Promise<NotificationResponse> {
    const {
      businessId,
      userId,
      currentWeekOnly = false,
      unreadOnly = false,
      type,
      limit = 50,
      offset = 0,
    } = filters;

    if (!businessId) {
      throw new BadRequestException('businessId is required');
    }

    if (!userId) {
      throw new BadRequestException('userId is required for fetching notifications');
    }

    const whereConditions: FindOptionsWhere<InAppNotification> = {
      businessId,
      userId,
    };

    if (unreadOnly) {
      whereConditions.read = false;
    }

    if (type) {
      whereConditions.type = type;
    }

    // Add current week filtering if requested
    if (currentWeekOnly) {
      const weekRange = this.weekFilterService.getCurrentWeek();
      whereConditions.createdAt = Between(
        weekRange.startDate,
        weekRange.endDate,
      );
    }

    const [notifications, totalCount] =
      await this.notificationRepository.findAndCount({
        where: whereConditions,
        order: { createdAt: 'DESC' },
        take: limit,
        skip: offset,
        relations: ['business', 'user', 'booking'],
      });

    // Get unread count separately for badge
    const unreadCount = await this.getUnreadCount(businessId, userId);

    return {
      notifications,
      unreadCount,
      totalCount,
      hasMore: offset + notifications.length < totalCount,
    };
  }

  /**
   * Get current week notifications only
   */
  async getCurrentWeekNotifications(
    businessId: string,
    userId: string,
  ): Promise<InAppNotification[]> {
    const response = await this.getNotifications({
      businessId,
      userId,
      currentWeekOnly: true,
    });

    return response.notifications;
  }

  /**
   * Mark a notification as read
   */
  async markAsRead(notificationId: string, userId: string): Promise<void> {
    if (!notificationId || !userId) {
      throw new BadRequestException('notificationId and userId are required');
    }

    const notification = await this.notificationRepository.findOne({
      where: { id: notificationId, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found or access denied');
    }

    if (!notification.read) {
      notification.read = true;
      notification.readAt = new Date();
      await this.notificationRepository.save(notification);
    }
  }

  /**
   * Mark all notifications as read for a business-user combination
   */
  async markAllAsRead(businessId: string, userId: string): Promise<void> {
    if (!businessId || !userId) {
      throw new BadRequestException('businessId and userId are required');
    }

    await this.notificationRepository.update(
      {
        businessId,
        userId,
        read: false,
      },
      {
        read: true,
        readAt: new Date(),
      },
    );
  }

  /**
   * Delete a notification
   */
  async deleteNotification(
    notificationId: string,
    userId: string,
  ): Promise<void> {
    if (!notificationId || !userId) {
      throw new BadRequestException('notificationId and userId are required');
    }

    const result = await this.notificationRepository.delete({
      id: notificationId,
      userId,
    });

    if (result.affected === 0) {
      throw new NotFoundException('Notification not found or access denied');
    }
  }

  /**
   * Get unread notification count for badge
   */
  async getUnreadCount(businessId: string, userId: string): Promise<number> {
    if (!businessId || !userId) {
      throw new BadRequestException('businessId and userId are required');
    }

    return await this.notificationRepository.count({
      where: {
        businessId,
        userId,
        read: false,
      },
    });
  }

  /**
   * Update badge count (for real-time updates)
   */
  async updateBadgeCount(businessId: string, userId: string): Promise<number> {
    return await this.getUnreadCount(businessId, userId);
  }

  /**
   * Get user notification preferences for a business
   */
  async getUserPreferences(
    businessId: string,
    userId: string,
  ): Promise<InAppNotificationPreferences> {
    if (!businessId || !userId) {
      throw new BadRequestException('businessId and userId are required');
    }

    const preferences = await this.preferencesRepository.findOne({
      where: { businessId, userId },
    });

    if (!preferences) {
      // Return default preferences if none exist
      return {
        enabled: false,
        bookingReminders: false,
        bookingCancellations: false,
        bookingCreated: false,
        reminderTiming: 60,
      };
    }

    return preferences.preferences;
  }

  /**
   * Update user notification preferences for a business
   */
  async updateUserPreferences(
    businessId: string,
    userId: string,
    preferences: InAppNotificationPreferences,
  ): Promise<void> {
    if (!businessId || !userId) {
      throw new BadRequestException('businessId and userId are required');
    }

    if (!preferences) {
      throw new BadRequestException('preferences are required');
    }

    const existingPreferences = await this.preferencesRepository.findOne({
      where: { businessId, userId },
    });

    if (existingPreferences) {
      existingPreferences.preferences = preferences;
      await this.preferencesRepository.save(existingPreferences);
    } else {
      const newPreferences = this.preferencesRepository.create({
        businessId,
        userId,
        preferences,
      });
      await this.preferencesRepository.save(newPreferences);
    }
  }

  /**
   * Clean up old notifications (older than current week)
   * @deprecated Use NotificationCleanupService instead
   */
  async cleanupOldNotifications(): Promise<void> {
    const weekRange = this.weekFilterService.getCurrentWeek();

    await this.notificationRepository.delete({
      createdAt: Between(new Date(0), weekRange.startDate),
    });
  }

  /**
   * Check if a date is in the current week
   */
  isInCurrentWeek(date: Date): boolean {
    return this.weekFilterService.isInCurrentWeek(date);
  }

  /**
   * Filter notifications to current week only
   */
  filterCurrentWeekNotifications(
    notifications: InAppNotification[],
  ): InAppNotification[] {
    return this.weekFilterService.filterCurrentWeekItems(notifications);
  }

  /**
   * Get current week date range (Monday to Sunday)
   */
  getCurrentWeek(): WeekRange {
    return this.weekFilterService.getCurrentWeek();
  }
}
