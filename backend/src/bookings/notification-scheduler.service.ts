import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Booking } from './entities/booking.entity';
import { BookingNotificationService } from '../notifications/booking-notification.service';
import { InAppNotificationService } from '../notifications/in-app-notification.service';
import { BusinessUsersService } from '../business/business-users.service';
import { NotificationType } from '../notifications/enum';
import { BookingStatus } from './enum/booking.enum';

@Injectable()
export class NotificationSchedulerService {
  private readonly logger = new Logger(NotificationSchedulerService.name);

  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    private readonly bookingNotificationService: BookingNotificationService,
    private readonly inAppNotificationService: InAppNotificationService,
    private readonly businessUsersService: BusinessUsersService,
  ) {}

  /**
   * Run every minutes to check for booking reminders
   */
  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async handleBookingReminders() {
    try {
      this.logger.log('Running scheduled booking reminder check...');
      await this.processBookingReminders();
      this.logger.log('Completed scheduled booking reminder check');
    } catch (error) {
      this.logger.error(
        'Failed to process scheduled booking reminders:',
        error,
      );
    }
  }

  /**
   * Manual trigger for booking reminders (for testing or manual execution)
   */
  async triggerBookingReminders(): Promise<void> {
    try {
      this.logger.log('Manually triggering booking reminder check...');
      await this.processBookingReminders();
      this.logger.log('Completed manual booking reminder check');
    } catch (error) {
      this.logger.error('Failed to manually trigger booking reminders:', error);
      throw error;
    }
  }

  /**
   * Process booking reminders based on user preferences
   */
  private async processBookingReminders(): Promise<void> {
    try {
      // Get all upcoming bookings in the next 24 hours
      const now = new Date();
      const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

      const upcomingBookings = await this.bookingRepository.find({
        where: {
          startTime: Between(now, next24Hours),
          status: BookingStatus.APPROVED,
        },
        relations: ['business', 'service'],
      });

      this.logger.log(
        `Found ${upcomingBookings.length} upcoming bookings to check for reminders`,
      );

      for (const booking of upcomingBookings) {
        await this.processBookingReminderForBusiness(booking);
      }
    } catch (error) {
      this.logger.error('Error processing booking reminders:', error);
      throw error;
    }
  }

  /**
   * Process reminder for a specific booking based on business user preferences
   */
  private async processBookingReminderForBusiness(
    booking: Booking,
  ): Promise<void> {
    try {
      // Get all business users
      const businessUsers = await this.businessUsersService.getBusinessUsers(
        booking.businessId,
      );

      for (const businessUser of businessUsers) {
        await this.checkAndSendReminder(booking, businessUser.userId);
      }
    } catch (error) {
      this.logger.error(
        `Error processing reminder for booking ${booking.id}:`,
        error,
      );
    }
  }

  /**
   * Check user preferences and send reminder if needed
   */
  private async checkAndSendReminder(
    booking: Booking,
    userId: string,
  ): Promise<void> {
    try {
      // Get user preferences
      const preferences =
        await this.inAppNotificationService.getUserPreferences(
          booking.businessId,
          userId,
        );

      // Check if reminders are enabled
      if (!preferences.enabled || !preferences.bookingReminders) {
        this.logger.debug(
          `Reminders disabled for user ${userId} in business ${booking.businessId}`,
        );
        return;
      }

      // Calculate time until booking
      const now = new Date();
      const timeUntilBooking = booking.startTime.getTime() - now.getTime();
      const minutesUntilBooking = Math.floor(timeUntilBooking / (1000 * 60));

      // Check if we should send reminder based on user's timing preference
      const reminderTiming = preferences.reminderTiming || 60; // Default to 60 minutes

      // Send reminder if we're within the reminder window (±5 minutes for scheduling tolerance)
      if (
        minutesUntilBooking <= reminderTiming &&
        minutesUntilBooking >= reminderTiming - 5
      ) {
        // Check if we already sent a reminder for this booking to this user
        const existingReminder =
          await this.inAppNotificationService.getNotifications({
            businessId: booking.businessId,
            userId,
            type: NotificationType.BOOKING_REMINDER,
            limit: 1,
          });

        const hasExistingReminder = existingReminder.notifications.some(
          (notification) => notification.bookingId === booking.id,
        );

        if (hasExistingReminder) {
          this.logger.debug(
            `Reminder already sent for booking ${booking.id} to user ${userId}`,
          );
          return;
        }

        // Send the reminder
        await this.sendBookingReminder(booking, userId);
        this.logger.log(
          `Sent reminder for booking ${booking.id} to user ${userId}`,
        );
      }
    } catch (error) {
      this.logger.error(
        `Error checking reminder for booking ${booking.id} and user ${userId}:`,
        error,
      );
    }
  }

  /**
   * Send booking reminder notification
   */
  private async sendBookingReminder(
    booking: Booking,
    userId: string,
  ): Promise<void> {
    try {
      const eventData = {
        bookingId: booking.id,
        businessId: booking.businessId,
        userId,
        customerId: booking.userId,
        customerName: booking.customerName,
        serviceName: booking.service?.name,
        appointmentTime: booking.startTime.toLocaleString(),
        bookingReference: booking.id.slice(-8).toUpperCase(),
      };

      await this.bookingNotificationService.notifyBookingReminder(eventData);
    } catch (error) {
      this.logger.error(
        `Failed to send booking reminder for booking ${booking.id}:`,
        error,
      );
      throw error;
    }
  }
}
