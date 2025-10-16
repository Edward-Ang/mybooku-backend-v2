/**
 * Tests for Notification Scheduler
 */

import { NotificationScheduler, BookingData } from '../notification-scheduler';
import { NotificationPreferences, DEFAULT_NOTIFICATION_PREFERENCES } from '@/types/notifications';
import { PushNotificationService } from '../push-notification.service';

// Mock PushNotificationService
jest.mock('../push-notification.service', () => ({
  PushNotificationService: {
    showLocalNotification: jest.fn(),
  },
}));

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Mock window.dispatchEvent
const mockDispatchEvent = jest.fn();
Object.defineProperty(window, 'dispatchEvent', {
  value: mockDispatchEvent,
});

describe('NotificationScheduler', () => {
  let scheduler: NotificationScheduler;
  let mockBooking: BookingData;
  let mockPreferences: NotificationPreferences;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    
    // Reset singleton instance
    (NotificationScheduler as any).instance = undefined;
    scheduler = NotificationScheduler.getInstance();
    
    mockBooking = {
      id: 'test-booking-1',
      businessId: 'test-business',
      customerName: 'John Doe',
      customerEmail: 'john@example.com',
      serviceName: 'Haircut',
      appointmentTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours from now
      duration: 30,
      bookingReference: 'REF-001',
      status: 'confirmed',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    mockPreferences = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      push: {
        ...DEFAULT_NOTIFICATION_PREFERENCES.push,
        bookingReminders: true,
        bookingCancellations: true,
        reminderTiming: 60, // 1 hour before
        enabled: true,
      },
    };

    mockLocalStorage.getItem.mockReturnValue(null);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('getInstance', () => {
    it('should return the same instance (singleton)', () => {
      const instance1 = NotificationScheduler.getInstance();
      const instance2 = NotificationScheduler.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('updatePreferences', () => {
    it('should update preferences and reschedule notifications', () => {
      scheduler.updatePreferences(mockPreferences);
      
      // Schedule a booking reminder
      scheduler.scheduleBookingReminder(mockBooking);
      
      // Verify notification was scheduled
      const scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(1);
      expect(scheduled[0].type).toBe('booking_reminder');
    });
  });

  describe('scheduleBookingReminder', () => {
    beforeEach(() => {
      scheduler.updatePreferences(mockPreferences);
    });

    it('should schedule a booking reminder', () => {
      scheduler.scheduleBookingReminder(mockBooking);
      
      const scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(1);
      
      const notification = scheduled[0];
      expect(notification.type).toBe('booking_reminder');
      expect(notification.bookingId).toBe(mockBooking.id);
      expect(notification.sent).toBe(false);
    });

    it('should not schedule reminder if reminders are disabled', () => {
      const disabledPreferences = {
        ...mockPreferences,
        push: { ...mockPreferences.push, bookingReminders: false },
      };
      scheduler.updatePreferences(disabledPreferences);
      
      scheduler.scheduleBookingReminder(mockBooking);
      
      const scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(0);
    });

    it('should not schedule reminder if appointment time has passed', () => {
      const pastBooking = {
        ...mockBooking,
        appointmentTime: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
      };
      
      scheduler.scheduleBookingReminder(pastBooking);
      
      const scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(0);
    });

    it('should calculate correct scheduled time based on reminder timing', () => {
      const customPreferences = {
        ...mockPreferences,
        push: { ...mockPreferences.push, reminderTiming: 30 }, // 30 minutes before
      };
      scheduler.updatePreferences(customPreferences);
      
      scheduler.scheduleBookingReminder(mockBooking);
      
      const scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(1);
      
      const appointmentTime = new Date(mockBooking.appointmentTime).getTime();
      const expectedScheduledTime = appointmentTime - (30 * 60 * 1000); // 30 minutes before
      
      expect(scheduled[0].scheduledTime).toBe(expectedScheduledTime);
    });

    it('should not schedule reminder if scheduled time has passed', () => {
      // Mock booking with appointment in 30 minutes but reminder timing of 1 hour
      const soonBooking = {
        ...mockBooking,
        appointmentTime: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 minutes from now
      };
      
      scheduler.scheduleBookingReminder(soonBooking);
      
      // Should not have scheduled any notifications since time has passed
      const scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(0);
    });
  });

  describe('sendBookingCancellation', () => {
    beforeEach(() => {
      scheduler.updatePreferences(mockPreferences);
    });

    it('should send cancellation notification immediately', async () => {
      await scheduler.sendBookingCancellation(mockBooking);
      
      expect(PushNotificationService.showLocalNotification).toHaveBeenCalled();
      expect(mockDispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'notification-received',
        })
      );
    });

    it('should not send cancellation if cancellations are disabled', async () => {
      const disabledPreferences = {
        ...mockPreferences,
        push: { ...mockPreferences.push, bookingCancellations: false },
      };
      scheduler.updatePreferences(disabledPreferences);
      
      await scheduler.sendBookingCancellation(mockBooking);
      
      expect(PushNotificationService.showLocalNotification).not.toHaveBeenCalled();
    });

    it('should handle notification send failure and schedule retry', async () => {
      (PushNotificationService.showLocalNotification as jest.Mock).mockRejectedValue(
        new Error('Notification failed')
      );
      
      await scheduler.sendBookingCancellation(mockBooking);
      
      const scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(1);
      expect(scheduled[0].type).toBe('booking_cancellation');
      expect(scheduled[0].attempts).toBe(1);
    });
  });

  describe('cancelBookingNotifications', () => {
    beforeEach(() => {
      scheduler.updatePreferences(mockPreferences);
    });

    it('should cancel all notifications for a booking', () => {
      // Schedule a reminder
      scheduler.scheduleBookingReminder(mockBooking);
      
      let scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(1);
      
      // Cancel notifications
      scheduler.cancelBookingNotifications(mockBooking.id);
      
      scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(0);
    });

    it('should not cancel already sent notifications', async () => {
      // Schedule and send a notification
      scheduler.scheduleBookingReminder(mockBooking);
      
      // Manually mark as sent
      const scheduled = scheduler.getScheduledNotifications();
      scheduled[0].sent = true;
      
      scheduler.cancelBookingNotifications(mockBooking.id);
      
      // Should still have the sent notification
      const remaining = scheduler.getScheduledNotifications();
      expect(remaining).toHaveLength(1);
      expect(remaining[0].sent).toBe(true);
    });
  });

  describe('rescheduleBookingReminder', () => {
    beforeEach(() => {
      scheduler.updatePreferences(mockPreferences);
    });

    it('should cancel existing reminder and schedule new one', () => {
      // Schedule initial reminder
      scheduler.scheduleBookingReminder(mockBooking);
      
      let scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(1);
      const originalScheduledTime = scheduled[0].scheduledTime;
      
      // Update booking time
      const updatedBooking = {
        ...mockBooking,
        appointmentTime: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(), // 4 hours from now
      };
      
      scheduler.rescheduleBookingReminder(updatedBooking);
      
      scheduled = scheduler.getScheduledNotifications();
      expect(scheduled).toHaveLength(1);
      expect(scheduled[0].scheduledTime).not.toBe(originalScheduledTime);
    });
  });

  describe('notification content generation', () => {
    beforeEach(() => {
      scheduler.updatePreferences(mockPreferences);
    });

    it('should generate correct reminder notification content', () => {
      scheduler.scheduleBookingReminder(mockBooking);
      
      const scheduled = scheduler.getScheduledNotifications();
      const notification = scheduled[0].notification;
      
      expect(notification.title).toBe('Upcoming Appointment Reminder');
      expect(notification.message).toContain(mockBooking.customerName);
      expect(notification.message).toContain(mockBooking.serviceName);
      expect(notification.type).toBe('booking_reminder');
      expect(notification.data?.customerName).toBe(mockBooking.customerName);
      expect(notification.data?.serviceName).toBe(mockBooking.serviceName);
    });

    it('should generate correct cancellation notification content', async () => {
      (PushNotificationService.showLocalNotification as jest.Mock).mockRejectedValue(
        new Error('Test error')
      );
      
      await scheduler.sendBookingCancellation(mockBooking);
      
      const scheduled = scheduler.getScheduledNotifications();
      const notification = scheduled[0].notification;
      
      expect(notification.title).toBe('Booking Cancelled');
      expect(notification.message).toContain(mockBooking.customerName);
      expect(notification.message).toContain(mockBooking.serviceName);
      expect(notification.type).toBe('booking_cancellation');
    });
  });

  describe('cleanup', () => {
    beforeEach(() => {
      scheduler.updatePreferences(mockPreferences);
    });

    it('should remove old sent notifications', () => {
      // Create old sent notification
      const oldNotification = {
        id: 'old-notification',
        bookingId: 'old-booking',
        type: 'booking_reminder' as const,
        scheduledTime: Date.now() - 2 * 24 * 60 * 60 * 1000, // 2 days ago
        notification: {} as any,
        sent: true,
        attempts: 1,
      };
      
      // Add to scheduler's internal map
      (scheduler as any).scheduledNotifications.set(oldNotification.id, oldNotification);
      
      scheduler.cleanup();
      
      const remaining = scheduler.getScheduledNotifications();
      expect(remaining.find(n => n.id === oldNotification.id)).toBeUndefined();
    });

    it('should remove old failed notifications', () => {
      // Create old failed notification
      const failedNotification = {
        id: 'failed-notification',
        bookingId: 'failed-booking',
        type: 'booking_cancellation' as const,
        scheduledTime: Date.now() - 2 * 24 * 60 * 60 * 1000, // 2 days ago
        notification: {} as any,
        sent: false,
        attempts: 3,
        lastAttempt: Date.now() - 2 * 24 * 60 * 60 * 1000, // 2 days ago
      };
      
      // Add to scheduler's internal map
      (scheduler as any).scheduledNotifications.set(failedNotification.id, failedNotification);
      
      scheduler.cleanup();
      
      const remaining = scheduler.getScheduledNotifications();
      expect(remaining.find(n => n.id === failedNotification.id)).toBeUndefined();
    });
  });

  describe('storage persistence', () => {
    it('should save scheduled notifications to localStorage', () => {
      scheduler.updatePreferences(mockPreferences);
      scheduler.scheduleBookingReminder(mockBooking);
      
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
        'scheduled_notifications',
        expect.any(String)
      );
      
      // Verify the saved data structure
      const savedData = JSON.parse(mockLocalStorage.setItem.mock.calls[0][1]);
      expect(savedData).toHaveLength(1);
      expect(savedData[0].id).toContain('reminder_');
      expect(savedData[0].bookingId).toBe(mockBooking.id);
    });
  });
});