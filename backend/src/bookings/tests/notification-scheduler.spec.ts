import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { NotificationSchedulerService } from '../notification-scheduler.service';
import { BookingNotificationService } from '../../notifications/booking-notification.service';
import { InAppNotificationService } from '../../notifications/in-app-notification.service';
import { BusinessUsersService } from '../../business/business-users.service';
import { Booking } from '../entities/booking.entity';
import { BookingStatus } from '../enum/booking.enum';
import { NotificationType } from '../../notifications/enum';

describe('NotificationSchedulerService', () => {
  let service: NotificationSchedulerService;
  let bookingRepository: Repository<Booking>;
  let bookingNotificationService: BookingNotificationService;
  let inAppNotificationService: InAppNotificationService;
  let businessUsersService: BusinessUsersService;

  const mockBookingRepository = {
    find: jest.fn(),
  };

  const mockBookingNotificationService = {
    notifyBookingReminder: jest.fn(),
  };

  const mockInAppNotificationService = {
    getUserPreferences: jest.fn(),
    getNotifications: jest.fn(),
  };

  const mockBusinessUsersService = {
    getBusinessUsers: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationSchedulerService,
        {
          provide: getRepositoryToken(Booking),
          useValue: mockBookingRepository,
        },
        {
          provide: BookingNotificationService,
          useValue: mockBookingNotificationService,
        },
        {
          provide: InAppNotificationService,
          useValue: mockInAppNotificationService,
        },
        {
          provide: BusinessUsersService,
          useValue: mockBusinessUsersService,
        },
      ],
    }).compile();

    service = module.get<NotificationSchedulerService>(
      NotificationSchedulerService,
    );
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );
    bookingNotificationService = module.get<BookingNotificationService>(
      BookingNotificationService,
    );
    inAppNotificationService = module.get<InAppNotificationService>(
      InAppNotificationService,
    );
    businessUsersService =
      module.get<BusinessUsersService>(BusinessUsersService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('triggerBookingReminders', () => {
    it('should process booking reminders for users with enabled preferences', async () => {
      // Arrange
      const now = new Date();
      const reminderTime = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

      const mockBooking = {
        id: 'booking-1',
        businessId: 'business-1',
        customerName: 'John Doe',
        startTime: reminderTime,
        status: BookingStatus.APPROVED,
        service: {
          id: 'service-1',
          name: 'Test Service',
        },
      };

      const mockBusinessUsers = [
        {
          userId: 'user-1',
          user: { id: 'user-1', name: 'Business Owner' },
          role: 'owner' as const,
          businessId: 'business-1',
        },
      ];

      const mockPreferences = {
        enabled: true,
        bookingReminders: true,
        reminderTiming: 60, // 60 minutes before
        bookingCreated: true,
        bookingCancellations: true,
        bookingUpdates: true,
        emergencyAlerts: true,
        showBadgeCount: true,
        autoMarkReadOnView: false,
      };

      const mockExistingNotifications = {
        notifications: [], // No existing reminders
        unreadCount: 0,
        totalCount: 0,
        hasMore: false,
      };

      mockBookingRepository.find.mockResolvedValue([mockBooking]);
      mockBusinessUsersService.getBusinessUsers.mockResolvedValue(
        mockBusinessUsers,
      );
      mockInAppNotificationService.getUserPreferences.mockResolvedValue(
        mockPreferences,
      );
      mockInAppNotificationService.getNotifications.mockResolvedValue(
        mockExistingNotifications,
      );

      // Act
      await service.triggerBookingReminders();

      // Assert
      expect(mockBookingRepository.find).toHaveBeenCalledWith({
        where: {
          startTime: expect.any(Object), // Between now and next 24 hours
          status: BookingStatus.APPROVED,
        },
        relations: ['business', 'service'],
      });

      expect(mockBusinessUsersService.getBusinessUsers).toHaveBeenCalledWith(
        'business-1',
      );
      expect(
        mockInAppNotificationService.getUserPreferences,
      ).toHaveBeenCalledWith('business-1', 'user-1');
      expect(
        mockBookingNotificationService.notifyBookingReminder,
      ).toHaveBeenCalledWith({
        bookingId: 'booking-1',
        businessId: 'business-1',
        userId: 'user-1',
        customerId: undefined,
        customerName: 'John Doe',
        serviceName: 'Test Service',
        appointmentTime: expect.any(String),
        bookingReference: expect.any(String),
      });
    });

    it('should not send reminder if user has reminders disabled', async () => {
      // Arrange
      const now = new Date();
      const reminderTime = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

      const mockBooking = {
        id: 'booking-1',
        businessId: 'business-1',
        customerName: 'John Doe',
        startTime: reminderTime,
        status: BookingStatus.APPROVED,
        service: {
          id: 'service-1',
          name: 'Test Service',
        },
      };

      const mockBusinessUsers = [
        {
          userId: 'user-1',
          user: { id: 'user-1', name: 'Business Owner' },
          role: 'owner' as const,
          businessId: 'business-1',
        },
      ];

      const mockPreferences = {
        enabled: true,
        bookingReminders: false, // Reminders disabled
        reminderTiming: 60,
        bookingCreated: true,
        bookingCancellations: true,
        bookingUpdates: true,
        emergencyAlerts: true,
        showBadgeCount: true,
        autoMarkReadOnView: false,
      };

      mockBookingRepository.find.mockResolvedValue([mockBooking]);
      mockBusinessUsersService.getBusinessUsers.mockResolvedValue(
        mockBusinessUsers,
      );
      mockInAppNotificationService.getUserPreferences.mockResolvedValue(
        mockPreferences,
      );

      // Act
      await service.triggerBookingReminders();

      // Assert
      expect(
        mockBookingNotificationService.notifyBookingReminder,
      ).not.toHaveBeenCalled();
    });

    it('should not send reminder if already sent for this booking', async () => {
      // Arrange
      const now = new Date();
      const reminderTime = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

      const mockBooking = {
        id: 'booking-1',
        businessId: 'business-1',
        customerName: 'John Doe',
        startTime: reminderTime,
        status: BookingStatus.APPROVED,
        service: {
          id: 'service-1',
          name: 'Test Service',
        },
      };

      const mockBusinessUsers = [
        {
          userId: 'user-1',
          user: { id: 'user-1', name: 'Business Owner' },
          role: 'owner' as const,
          businessId: 'business-1',
        },
      ];

      const mockPreferences = {
        enabled: true,
        bookingReminders: true,
        reminderTiming: 60,
        bookingCreated: true,
        bookingCancellations: true,
        bookingUpdates: true,
        emergencyAlerts: true,
        showBadgeCount: true,
        autoMarkReadOnView: false,
      };

      const mockExistingNotifications = {
        notifications: [
          {
            id: 'notification-1',
            bookingId: 'booking-1',
            type: NotificationType.BOOKING_REMINDER,
          },
        ],
        unreadCount: 1,
        totalCount: 1,
        hasMore: false,
      };

      mockBookingRepository.find.mockResolvedValue([mockBooking]);
      mockBusinessUsersService.getBusinessUsers.mockResolvedValue(
        mockBusinessUsers,
      );
      mockInAppNotificationService.getUserPreferences.mockResolvedValue(
        mockPreferences,
      );
      mockInAppNotificationService.getNotifications.mockResolvedValue(
        mockExistingNotifications,
      );

      // Act
      await service.triggerBookingReminders();

      // Assert
      expect(
        mockBookingNotificationService.notifyBookingReminder,
      ).not.toHaveBeenCalled();
    });
  });
});
