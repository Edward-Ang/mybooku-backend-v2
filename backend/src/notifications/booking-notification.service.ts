import { Injectable, Logger } from '@nestjs/common';
import { InAppNotificationService } from './in-app-notification.service';
import { CreateNotificationRequest } from './interfaces';
import { BusinessUsersService } from '../business/business-users.service';
import { NotificationType } from './enum';
import { BookingEventData } from './interfaces';

@Injectable()
export class BookingNotificationService {
  private readonly logger = new Logger(BookingNotificationService.name);

  constructor(
    private readonly inAppNotificationService: InAppNotificationService,
    private readonly businessUsersService: BusinessUsersService,
  ) {}

  /**
   * Create notification for new booking
   */
  async notifyBookingCreated(eventData: BookingEventData): Promise<void> {
    try {
      const { customerName, serviceName, appointmentTime } = eventData;

      const notification: CreateNotificationRequest = {
        businessId: eventData.businessId,
        userId: eventData.userId,
        type: NotificationType.BOOKING_CREATED,
        title: 'New Booking Created',
        message: `New booking${appointmentTime ? ` at ${appointmentTime}` : ''}`,
        data: {
          customerName: eventData.customerName,
          serviceName: eventData.serviceName,
          appointmentTime: eventData.appointmentTime,
          bookingReference: eventData.bookingReference,
        },
        bookingId: eventData.bookingId,
        customerId: eventData.customerId,
      };

      console.log(notification);

      // Create notification directly (queuing happens at BookingProcessor level)
      await this.inAppNotificationService.createNotification(notification);
      this.logger.log(
        `Created booking created notification for booking ${eventData.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to create booking created notification: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Create notification for booking cancellation
   */
  async notifyBookingCancelled(eventData: BookingEventData): Promise<void> {
    try {
      const { customerName, serviceName, appointmentTime } = eventData;

      const notification: CreateNotificationRequest = {
        businessId: eventData.businessId,
        userId: eventData.userId,
        type: NotificationType.BOOKING_CANCELLATION,
        title: 'Booking Cancelled',
        message: `Booking cancelled${appointmentTime ? ` at ${appointmentTime}` : ''}`,
        data: {
          customerName: eventData.customerName,
          serviceName: eventData.serviceName,
          appointmentTime: eventData.appointmentTime,
          bookingReference: eventData.bookingReference,
        },
        bookingId: eventData.bookingId,
        customerId: eventData.customerId,
      };

      // Create notification directly (queuing happens at BookingProcessor level)
      await this.inAppNotificationService.createNotification(notification);
      this.logger.log(
        `Created booking cancellation notification for booking ${eventData.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to create booking cancellation notification: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Create notification for booking update
   */
  async notifyBookingUpdated(eventData: BookingEventData): Promise<void> {
    try {
      const { customerName, serviceName, appointmentTime } = eventData;

      const notification: CreateNotificationRequest = {
        businessId: eventData.businessId,
        userId: eventData.userId,
        type: NotificationType.BOOKING_UPDATED,
        title: 'Booking Updated',
        message: `Booking updated${appointmentTime ? ` at ${appointmentTime}` : ''}`,
        data: {
          customerName: eventData.customerName,
          serviceName: eventData.serviceName,
          appointmentTime: eventData.appointmentTime,
          bookingReference: eventData.bookingReference,
        },
        bookingId: eventData.bookingId,
        customerId: eventData.customerId,
      };

      // Create notification directly (queuing happens at BookingProcessor level)
      await this.inAppNotificationService.createNotification(notification);
      this.logger.log(
        `Created booking update notification for booking ${eventData.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to create booking update notification: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Create notification for booking reminder
   */
  async notifyBookingReminder(eventData: BookingEventData): Promise<void> {
    try {
      const { customerName, serviceName, appointmentTime } = eventData;

      const notification: CreateNotificationRequest = {
        businessId: eventData.businessId,
        userId: eventData.userId,
        type: NotificationType.BOOKING_REMINDER,
        title: 'Upcoming Appointment',
        message: `Reminder: Appointment${appointmentTime ? ` at ${appointmentTime}` : ''}`,
        data: {
          customerName: eventData.customerName,
          serviceName: eventData.serviceName,
          appointmentTime: eventData.appointmentTime,
          bookingReference: eventData.bookingReference,
        },
        bookingId: eventData.bookingId,
        customerId: eventData.customerId,
      };

      // Create notification directly (queuing happens at BookingProcessor level)
      await this.inAppNotificationService.createNotification(notification);
      this.logger.log(
        `Created booking reminder notification for booking ${eventData.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to create booking reminder notification: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Create emergency alert notification
   */
  async notifyEmergencyAlert(
    eventData: BookingEventData & { alertMessage: string },
  ): Promise<void> {
    try {
      const notification: CreateNotificationRequest = {
        businessId: eventData.businessId,
        userId: eventData.userId,
        type: NotificationType.EMERGENCY_ALERT,
        title: 'Emergency Alert',
        message: eventData.alertMessage,
        data: {
          customerName: eventData.customerName,
          serviceName: eventData.serviceName,
          appointmentTime: eventData.appointmentTime,
          bookingReference: eventData.bookingReference,
          alertMessage: eventData.alertMessage,
        },
        bookingId: eventData.bookingId,
        customerId: eventData.customerId,
      };

      // Create notification directly (queuing happens at BookingProcessor level)
      await this.inAppNotificationService.createNotification(notification);
      this.logger.log(
        `Created emergency alert notification for booking ${eventData.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to create emergency alert notification: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Create notifications for all business users with preference checking
   */
  async notifyBusinessUsers(
    eventData: BookingEventData,
    notificationType: NotificationType,
  ): Promise<void> {
    try {
      // If specific user is provided, only notify that user
      if (eventData.userId) {
        await this.createNotificationIfEnabled(eventData, notificationType);
        return;
      }

      // Get all business users (owner + staff)
      const businessUsers = await this.businessUsersService.getBusinessUsers(
        eventData.businessId,
      );

      // Create notifications for each user based on their preferences
      for (const businessUser of businessUsers) {
        const userEventData = {
          ...eventData,
          userId: businessUser.userId,
        };

        await this.createNotificationIfEnabled(userEventData, notificationType);
      }
    } catch (error) {
      this.logger.error(
        `Failed to notify business users: ${error.message}`,
        error.stack,
      );
    }
  }

  /**
   * Check user preferences and create notification if enabled
   */
  async createNotificationIfEnabled(
    eventData: BookingEventData,
    notificationType: NotificationType,
  ): Promise<void> {
    try {
      if (!eventData.userId) {
        this.logger.warn(
          'No userId provided for notification preference check',
        );
        return;
      }

      // Get user preferences to check if this notification type is enabled
      const preferences =
        await this.inAppNotificationService.getUserPreferences(
          eventData.businessId,
          eventData.userId,
        );

      // Check if notifications are enabled and the specific type is enabled
      if (!preferences.enabled) {
        this.logger.debug(
          `Notifications disabled for user ${eventData.userId} in business ${eventData.businessId}`,
        );
        return;
      }

      let typeEnabled = false;
      switch (notificationType) {
        case NotificationType.BOOKING_CREATED:
          typeEnabled = preferences.bookingCreated;
          break;
        case NotificationType.BOOKING_CANCELLATION:
          typeEnabled = preferences.bookingCancellations;
          break;
        case NotificationType.BOOKING_REMINDER:
          typeEnabled = preferences.bookingReminders;
          break;
        default:
          typeEnabled = true; // Default to enabled for unknown types
      }

      if (!typeEnabled) {
        this.logger.debug(
          `Notification type ${notificationType} disabled for user ${eventData.userId} in business ${eventData.businessId}`,
        );
        return;
      }

      // Create the appropriate notification based on type
      switch (notificationType) {
        case NotificationType.BOOKING_CREATED:
          await this.notifyBookingCreated(eventData);
          break;
        case NotificationType.BOOKING_CANCELLATION:
          await this.notifyBookingCancelled(eventData);
          break;
        case NotificationType.BOOKING_REMINDER:
          await this.notifyBookingReminder(eventData);
          break;
      }
    } catch (error) {
      this.logger.error(
        `Failed to create conditional notification: ${error.message}`,
        error.stack,
      );
    }
  }
}
