import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { BookingNotificationService } from '../booking-notification.service';
import { InAppNotificationService } from '../in-app-notification.service';
import { BookingEventData, CreateNotificationRequest } from '../interfaces';
import { InAppNotificationPreferences } from '../entities';
import { NotificationType } from '../enum';

describe('BookingNotificationService', () => {
  let service: BookingNotificationService;
  let inAppNotificationService: jest.Mocked<InAppNotificationService>;

  const mockEventData: BookingEventData = {
    bookingId: 'test-booking-id',
    businessId: 'test-business-id',
    userId: 'test-user-id',
    customerId: 'test-customer-id',
    customerName: 'John Doe',
    serviceName: 'Haircut',
    appointmentTime: '2024-01-15 10:00 AM',
    bookingReference: 'REF123',
  };

  const mockPreferences: InAppNotificationPreferences = {
    enabled: true, // Set to true for testing notification creation
    bookingReminders: true,
    bookingCancellations: true,
    bookingUpdates: true,
    bookingCreated: true,
    emergencyAlerts: true,
    reminderTiming: 60,
    showBadgeCount: true,
    autoMarkReadOnView: false,
  };

  beforeEach(async () => {
    const mockInAppNotificationService = {
      createNotification: jest.fn(),
      getUserPreferences: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingNotificationService,
        {
          provide: InAppNotificationService,
          useValue: mockInAppNotificationService,
        },
      ],
    }).compile();

    service = module.get<BookingNotificationService>(
      BookingNotificationService,
    );
    inAppNotificationService = module.get(InAppNotificationService);

    // Mock logger to avoid console output during tests
    jest.spyOn(Logger.prototype, 'log').mockImplementation();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'debug').mockImplementation();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('notifyBookingCreated', () => {
    it('should create booking created notification', async () => {
      inAppNotificationService.createNotification.mockResolvedValue({} as any);

      await service.notifyBookingCreated(mockEventData);

      expect(inAppNotificationService.createNotification).toHaveBeenCalledWith({
        businessId: mockEventData.businessId,
        userId: mockEventData.userId,
        type: NotificationType.BOOKING_CREATED,
        title: 'New Booking Created',
        message: 'New booking for Haircut with John Doe at 2024-01-15 10:00 AM',
        data: {
          customerName: mockEventData.customerName,
          serviceName: mockEventData.serviceName,
          appointmentTime: mockEventData.appointmentTime,
          bookingReference: mockEventData.bookingReference,
        },
        bookingId: mockEventData.bookingId,
        customerId: mockEventData.customerId,
      });
    });

    it('should handle missing optional data gracefully', async () => {
      const minimalEventData: BookingEventData = {
        bookingId: 'test-booking-id',
        businessId: 'test-business-id',
      };

      inAppNotificationService.createNotification.mockResolvedValue({} as any);

      await service.notifyBookingCreated(minimalEventData);

      expect(inAppNotificationService.createNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          message: 'New booking for service with customer',
        }),
      );
    });

    it('should log error when notification creation fails', async () => {
      const error = new Error('Database error');
      inAppNotificationService.createNotification.mockRejectedValue(error);

      await service.notifyBookingCreated(mockEventData);

      expect(Logger.prototype.error).toHaveBeenCalledWith(
        'Failed to create booking created notification: Database error',
        error.stack,
      );
    });
  });

  describe('notifyBookingCancelled', () => {
    it('should create booking cancellation notification', async () => {
      inAppNotificationService.createNotification.mockResolvedValue({} as any);

      await service.notifyBookingCancelled(mockEventData);

      expect(inAppNotificationService.createNotification).toHaveBeenCalledWith({
        businessId: mockEventData.businessId,
        userId: mockEventData.userId,
        type: NotificationType.BOOKING_CANCELLATION,
        title: 'Booking Cancelled',
        message:
          'Booking for Haircut with John Doe at 2024-01-15 10:00 AM has been cancelled',
        data: {
          customerName: mockEventData.customerName,
          serviceName: mockEventData.serviceName,
          appointmentTime: mockEventData.appointmentTime,
          bookingReference: mockEventData.bookingReference,
        },
        bookingId: mockEventData.bookingId,
        customerId: mockEventData.customerId,
      });
    });
  });

  describe('notifyBookingUpdated', () => {
    it('should create booking update notification', async () => {
      inAppNotificationService.createNotification.mockResolvedValue({} as any);

      await service.notifyBookingUpdated(mockEventData);

      expect(inAppNotificationService.createNotification).toHaveBeenCalledWith({
        businessId: mockEventData.businessId,
        userId: mockEventData.userId,
        type: NotificationType.BOOKING_UPDATED,
        title: 'Booking Updated',
        message:
          'Booking for Haircut with John Doe at 2024-01-15 10:00 AM has been updated',
        data: {
          customerName: mockEventData.customerName,
          serviceName: mockEventData.serviceName,
          appointmentTime: mockEventData.appointmentTime,
          bookingReference: mockEventData.bookingReference,
        },
        bookingId: mockEventData.bookingId,
        customerId: mockEventData.customerId,
      });
    });
  });

  describe('notifyBookingReminder', () => {
    it('should create booking reminder notification', async () => {
      inAppNotificationService.createNotification.mockResolvedValue({} as any);

      await service.notifyBookingReminder(mockEventData);

      expect(inAppNotificationService.createNotification).toHaveBeenCalledWith({
        businessId: mockEventData.businessId,
        userId: mockEventData.userId,
        type: NotificationType.BOOKING_REMINDER,
        title: 'Upcoming Appointment',
        message: 'Reminder: Haircut with John Doe at 2024-01-15 10:00 AM',
        data: {
          customerName: mockEventData.customerName,
          serviceName: mockEventData.serviceName,
          appointmentTime: mockEventData.appointmentTime,
          bookingReference: mockEventData.bookingReference,
        },
        bookingId: mockEventData.bookingId,
        customerId: mockEventData.customerId,
      });
    });
  });

  describe('notifyEmergencyAlert', () => {
    it('should create emergency alert notification', async () => {
      const alertEventData = {
        ...mockEventData,
        alertMessage: 'Emergency: System maintenance required',
      };

      inAppNotificationService.createNotification.mockResolvedValue({} as any);

      await service.notifyEmergencyAlert(alertEventData);

      expect(inAppNotificationService.createNotification).toHaveBeenCalledWith({
        businessId: mockEventData.businessId,
        userId: mockEventData.userId,
        type: NotificationType.EMERGENCY_ALERT,
        title: 'Emergency Alert',
        message: 'Emergency: System maintenance required',
        data: {
          customerName: mockEventData.customerName,
          serviceName: mockEventData.serviceName,
          appointmentTime: mockEventData.appointmentTime,
          bookingReference: mockEventData.bookingReference,
          alertMessage: 'Emergency: System maintenance required',
        },
        bookingId: mockEventData.bookingId,
        customerId: mockEventData.customerId,
      });
    });
  });

  describe('createNotificationIfEnabled', () => {
    beforeEach(() => {
      inAppNotificationService.getUserPreferences.mockResolvedValue(
        mockPreferences,
      );
      inAppNotificationService.createNotification.mockResolvedValue({} as any);
    });

    it('should create notification when type is enabled', async () => {
      const spy = jest.spyOn(service, 'notifyBookingCreated');

      await service.createNotificationIfEnabled(
        mockEventData,
        NotificationType.BOOKING_CREATED,
      );

      expect(inAppNotificationService.getUserPreferences).toHaveBeenCalledWith(
        mockEventData.businessId,
        mockEventData.userId,
      );
      expect(spy).toHaveBeenCalledWith(mockEventData);
    });

    it('should not create notification when notifications are disabled', async () => {
      const disabledPreferences = { ...mockPreferences, enabled: false };
      inAppNotificationService.getUserPreferences.mockResolvedValue(
        disabledPreferences,
      );

      const spy = jest.spyOn(service, 'notifyBookingCreated');

      await service.createNotificationIfEnabled(
        mockEventData,
        NotificationType.BOOKING_CREATED,
      );

      expect(spy).not.toHaveBeenCalled();
      expect(Logger.prototype.debug).toHaveBeenCalledWith(
        `Notifications disabled for user ${mockEventData.userId} in business ${mockEventData.businessId}`,
      );
    });

    it('should not create notification when specific type is disabled', async () => {
      const typeDisabledPreferences = {
        ...mockPreferences,
        bookingCreated: false,
      };
      inAppNotificationService.getUserPreferences.mockResolvedValue(
        typeDisabledPreferences,
      );

      const spy = jest.spyOn(service, 'notifyBookingCreated');

      await service.createNotificationIfEnabled(
        mockEventData,
        NotificationType.BOOKING_CREATED,
      );

      expect(spy).not.toHaveBeenCalled();
      expect(Logger.prototype.debug).toHaveBeenCalledWith(
        `Notification type ${NotificationType.BOOKING_CREATED} disabled for user ${mockEventData.userId} in business ${mockEventData.businessId}`,
      );
    });

    it('should handle different notification types correctly', async () => {
      const spyReminder = jest.spyOn(service, 'notifyBookingReminder');
      const spyCancellation = jest.spyOn(service, 'notifyBookingCancelled');
      const spyUpdate = jest.spyOn(service, 'notifyBookingUpdated');

      await service.createNotificationIfEnabled(
        mockEventData,
        NotificationType.BOOKING_REMINDER,
      );
      await service.createNotificationIfEnabled(
        mockEventData,
        NotificationType.BOOKING_CANCELLATION,
      );
      await service.createNotificationIfEnabled(
        mockEventData,
        NotificationType.BOOKING_UPDATED,
      );

      expect(spyReminder).toHaveBeenCalledWith(mockEventData);
      expect(spyCancellation).toHaveBeenCalledWith(mockEventData);
      expect(spyUpdate).toHaveBeenCalledWith(mockEventData);
    });

    it('should handle emergency alerts with alert message', async () => {
      const alertEventData = {
        ...mockEventData,
        alertMessage: 'Emergency: System maintenance required',
      };

      const spy = jest.spyOn(service, 'notifyEmergencyAlert');

      await service.createNotificationIfEnabled(
        alertEventData,
        NotificationType.EMERGENCY_ALERT,
      );

      expect(spy).toHaveBeenCalledWith(alertEventData);
    });

    it('should log error when preference check fails', async () => {
      const error = new Error('Database error');
      inAppNotificationService.getUserPreferences.mockRejectedValue(error);

      await service.createNotificationIfEnabled(
        mockEventData,
        NotificationType.BOOKING_CREATED,
      );

      expect(Logger.prototype.error).toHaveBeenCalledWith(
        'Failed to create conditional notification: Database error',
        error.stack,
      );
    });
  });
});
