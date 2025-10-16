/**
 * Tests for Notification Manager
 */

import { NotificationManager, BookingEventHelpers } from '../notification-manager';
import { notificationScheduler, BookingData } from '../notification-scheduler';
import { NotificationPreferences, DEFAULT_NOTIFICATION_PREFERENCES } from '@/types/notifications';

// Mock notification scheduler
jest.mock('../notification-scheduler', () => ({
  notificationScheduler: {
    updatePreferences: jest.fn(),
    scheduleBookingReminder: jest.fn(),
    rescheduleBookingReminder: jest.fn(),
    sendBookingCancellation: jest.fn(),
    cancelBookingNotifications: jest.fn(),
    cleanup: jest.fn(),
    getScheduledNotifications: jest.fn(() => []),
    getBookingNotifications: jest.fn(() => []),
  },
  NotificationScheduler: {
    getInstance: jest.fn(),
  },
}));

describe('NotificationManager', () => {
  let manager: NotificationManager;
  let mockBooking: BookingData;
  let mockPreferences: NotificationPreferences;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    
    // Reset singleton instance
    (NotificationManager as any).instance = undefined;
    manager = NotificationManager.getInstance();
    
    mockBooking = {
      id: 'test-booking-1',
      businessId: 'test-business',
      customerName: 'John Doe',
      customerEmail: 'john@example.com',
      serviceName: 'Haircut',
      appointmentTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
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
        enabled: true,
      },
    };
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('getInstance', () => {
    it('should return the same instance (singleton)', () => {
      const instance1 = NotificationManager.getInstance();
      const instance2 = NotificationManager.getInstance();
      expect(instance1).toBe(instance2);
    });
  });

  describe('initialize', () => {
    it('should initialize with preferences and update scheduler', () => {
      manager.initialize(mockPreferences);
      
      expect(notificationScheduler.updatePreferences).toHaveBeenCalledWith(mockPreferences);
    });
  });

  describe('updatePreferences', () => {
    it('should update preferences and notify scheduler', () => {
      const newPreferences = {
        ...mockPreferences,
        push: { ...mockPreferences.push, reminderTiming: 120 },
      };
      
      manager.updatePreferences(newPreferences);
      
      expect(notificationScheduler.updatePreferences).toHaveBeenCalledWith(newPreferences);
    });
  });

  describe('handleBookingEvent', () => {
    beforeEach(() => {
      manager.initialize(mockPreferences);
    });

    describe('booking created', () => {
      it('should schedule reminder for new booking', async () => {
        const event = BookingEventHelpers.created(mockBooking);
        
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.scheduleBookingReminder).toHaveBeenCalledWith(mockBooking);
      });

      it('should not schedule reminder if reminders are disabled', async () => {
        const disabledPreferences = {
          ...mockPreferences,
          push: { ...mockPreferences.push, bookingReminders: false },
        };
        manager.updatePreferences(disabledPreferences);
        
        const event = BookingEventHelpers.created(mockBooking);
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.scheduleBookingReminder).not.toHaveBeenCalled();
      });
    });

    describe('booking updated', () => {
      it('should reschedule reminder when appointment time changes', async () => {
        const previousBooking = { ...mockBooking };
        const updatedBooking = {
          ...mockBooking,
          appointmentTime: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
        };
        
        const event = BookingEventHelpers.updated(updatedBooking, previousBooking);
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.rescheduleBookingReminder).toHaveBeenCalledWith(updatedBooking);
      });

      it('should not reschedule if appointment time unchanged', async () => {
        const previousBooking = { ...mockBooking };
        const updatedBooking = { ...mockBooking, customerName: 'Jane Doe' };
        
        const event = BookingEventHelpers.updated(updatedBooking, previousBooking);
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.rescheduleBookingReminder).not.toHaveBeenCalled();
      });

      it('should schedule reminder for new booking without previous booking', async () => {
        const event = BookingEventHelpers.updated(mockBooking);
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.scheduleBookingReminder).toHaveBeenCalledWith(mockBooking);
      });
    });

    describe('booking cancelled', () => {
      it('should cancel scheduled notifications and send cancellation', async () => {
        const event = BookingEventHelpers.cancelled(mockBooking);
        
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.cancelBookingNotifications).toHaveBeenCalledWith(mockBooking.id);
        expect(notificationScheduler.sendBookingCancellation).toHaveBeenCalledWith(mockBooking);
      });

      it('should not send cancellation if cancellations are disabled', async () => {
        const disabledPreferences = {
          ...mockPreferences,
          push: { ...mockPreferences.push, bookingCancellations: false },
        };
        manager.updatePreferences(disabledPreferences);
        
        const event = BookingEventHelpers.cancelled(mockBooking);
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.cancelBookingNotifications).toHaveBeenCalledWith(mockBooking.id);
        expect(notificationScheduler.sendBookingCancellation).not.toHaveBeenCalled();
      });
    });

    describe('booking completed', () => {
      it('should cancel all scheduled notifications', async () => {
        const event = BookingEventHelpers.completed(mockBooking);
        
        await manager.handleBookingEvent(event);
        
        expect(notificationScheduler.cancelBookingNotifications).toHaveBeenCalledWith(mockBooking.id);
      });
    });

    it('should handle events without initialization gracefully', async () => {
      // Create new manager without initialization
      (NotificationManager as any).instance = undefined;
      const uninitializedManager = NotificationManager.getInstance();
      
      const event = BookingEventHelpers.created(mockBooking);
      
      // Should not throw error
      await expect(uninitializedManager.handleBookingEvent(event)).resolves.toBeUndefined();
      
      // Should not call scheduler methods
      expect(notificationScheduler.scheduleBookingReminder).not.toHaveBeenCalled();
    });
  });

  describe('sendTestNotification', () => {
    beforeEach(() => {
      manager.initialize(mockPreferences);
    });

    it('should send test notification through scheduler', async () => {
      await manager.sendTestNotification();
      
      expect(notificationScheduler.sendBookingCancellation).toHaveBeenCalledWith(
        expect.objectContaining({
          customerName: 'John Doe',
          serviceName: 'Haircut',
          status: 'confirmed',
        })
      );
    });

    it('should not send test notification if not initialized', async () => {
      (NotificationManager as any).instance = undefined;
      const uninitializedManager = NotificationManager.getInstance();
      
      // Should not throw, but should not call scheduler
      await uninitializedManager.sendTestNotification();
      
      expect(notificationScheduler.sendBookingCancellation).not.toHaveBeenCalled();
    });
  });

  describe('getNotificationStats', () => {
    beforeEach(() => {
      manager.initialize(mockPreferences);
    });

    it('should return notification statistics', () => {
      const mockStats = [
        { sent: true, attempts: 1, scheduledTime: Date.now() - 1000 },
        { sent: false, attempts: 0, scheduledTime: Date.now() + 1000 },
        { sent: false, attempts: 3, scheduledTime: Date.now() - 1000 },
      ];
      
      (notificationScheduler.getScheduledNotifications as jest.Mock).mockReturnValue(mockStats);
      
      const stats = manager.getNotificationStats();
      
      expect(stats).toEqual({
        scheduled: 3,
        sent: 1,
        failed: 1,
        upcoming: 1,
      });
    });
  });

  describe('processBookingFromAPI', () => {
    it('should process API booking with standard fields', () => {
      const apiBooking = {
        id: 'api-booking-1',
        businessId: 'api-business',
        customerName: 'API Customer',
        serviceName: 'API Service',
        appointmentTime: '2024-01-01T10:00:00Z',
        status: 'confirmed',
      };
      
      const processed = NotificationManager.processBookingFromAPI(apiBooking);
      
      expect(processed).toEqual({
        id: 'api-booking-1',
        businessId: 'api-business',
        customerName: 'API Customer',
        customerEmail: undefined,
        serviceName: 'API Service',
        appointmentTime: '2024-01-01T10:00:00Z',
        duration: 30,
        bookingReference: undefined,
        status: 'confirmed',
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });

    it('should process API booking with nested customer object', () => {
      const apiBooking = {
        _id: 'mongo-booking-1',
        business_id: 'mongo-business',
        customer: {
          firstName: 'John',
          lastName: 'Doe',
          email: 'john@example.com',
        },
        service: {
          name: 'Haircut',
          duration: 45,
        },
        startTime: '2024-01-01T10:00:00Z',
        created_at: '2024-01-01T08:00:00Z',
        updated_at: '2024-01-01T08:30:00Z',
      };
      
      const processed = NotificationManager.processBookingFromAPI(apiBooking);
      
      expect(processed).toEqual({
        id: 'mongo-booking-1',
        businessId: 'mongo-business',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        serviceName: 'Haircut',
        appointmentTime: '2024-01-01T10:00:00Z',
        duration: 45,
        bookingReference: undefined,
        status: 'confirmed',
        createdAt: '2024-01-01T08:00:00Z',
        updatedAt: '2024-01-01T08:30:00Z',
      });
    });

    it('should handle missing customer name gracefully', () => {
      const apiBooking = {
        id: 'no-name-booking',
        customer: {},
        service: { name: 'Service' },
      };
      
      const processed = NotificationManager.processBookingFromAPI(apiBooking);
      
      expect(processed.customerName).toBe('');
    });
  });

  describe('processBulkBookings', () => {
    beforeEach(() => {
      manager.initialize(mockPreferences);
    });

    it('should process multiple bookings and schedule reminders', async () => {
      const apiBookings = [
        {
          id: 'bulk-1',
          customerName: 'Customer 1',
          serviceName: 'Service 1',
          appointmentTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          status: 'confirmed',
        },
        {
          id: 'bulk-2',
          customerName: 'Customer 2',
          serviceName: 'Service 2',
          appointmentTime: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
          status: 'confirmed',
        },
      ];
      
      await manager.processBulkBookings(apiBookings);
      
      expect(notificationScheduler.scheduleBookingReminder).toHaveBeenCalledTimes(2);
    });

    it('should only process future confirmed bookings', async () => {
      const apiBookings = [
        {
          id: 'future-confirmed',
          appointmentTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          status: 'confirmed',
        },
        {
          id: 'past-confirmed',
          appointmentTime: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          status: 'confirmed',
        },
        {
          id: 'future-cancelled',
          appointmentTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          status: 'cancelled',
        },
      ];
      
      await manager.processBulkBookings(apiBookings);
      
      expect(notificationScheduler.scheduleBookingReminder).toHaveBeenCalledTimes(1);
    });

    it('should not process bookings if reminders are disabled', async () => {
      const disabledPreferences = {
        ...mockPreferences,
        push: { ...mockPreferences.push, bookingReminders: false },
      };
      manager.updatePreferences(disabledPreferences);
      
      const apiBookings = [
        {
          id: 'test-booking',
          appointmentTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
          status: 'confirmed',
        },
      ];
      
      await manager.processBulkBookings(apiBookings);
      
      expect(notificationScheduler.scheduleBookingReminder).not.toHaveBeenCalled();
    });
  });

  describe('BookingEventHelpers', () => {
    it('should create correct event objects', () => {
      const createdEvent = BookingEventHelpers.created(mockBooking);
      expect(createdEvent).toEqual({
        type: 'created',
        booking: mockBooking,
      });

      const updatedEvent = BookingEventHelpers.updated(mockBooking, mockBooking);
      expect(updatedEvent).toEqual({
        type: 'updated',
        booking: mockBooking,
        previousBooking: mockBooking,
      });

      const cancelledEvent = BookingEventHelpers.cancelled(mockBooking);
      expect(cancelledEvent).toEqual({
        type: 'cancelled',
        booking: mockBooking,
      });

      const completedEvent = BookingEventHelpers.completed(mockBooking);
      expect(completedEvent).toEqual({
        type: 'completed',
        booking: mockBooking,
      });
    });
  });

  describe('cleanup interval', () => {
    beforeEach(() => {
      jest.spyOn(global, 'setInterval');
    });

    it('should set up cleanup interval on initialization', () => {
      // Create new instance to trigger initialization
      (NotificationManager as any).instance = undefined;
      NotificationManager.getInstance();
      
      // Verify setInterval was called
      expect(setInterval).toHaveBeenCalledWith(
        expect.any(Function),
        60 * 60 * 1000 // 1 hour
      );
    });

    it('should call scheduler cleanup when interval fires', () => {
      // Fast-forward time to trigger interval
      jest.advanceTimersByTime(60 * 60 * 1000);
      
      expect(notificationScheduler.cleanup).toHaveBeenCalled();
    });
  });
});