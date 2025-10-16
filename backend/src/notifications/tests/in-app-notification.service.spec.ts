import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  InAppNotificationService,
  CreateNotificationRequest,
  NotificationFilters,
} from './in-app-notification.service';
import {
  InAppNotification,
  UserNotificationPreferences,
  NotificationType,
} from '../entities';

describe('InAppNotificationService', () => {
  let service: InAppNotificationService;
  let notificationRepository: jest.Mocked<Repository<InAppNotification>>;
  let preferencesRepository: jest.Mocked<
    Repository<UserNotificationPreferences>
  >;

  const mockNotification: Partial<InAppNotification> = {
    id: 'test-notification-id',
    businessId: 'test-business-id',
    userId: 'test-user-id',
    type: NotificationType.BOOKING_CREATED,
    title: 'Test Notification',
    message: 'Test message',
    read: false,
    createdAt: new Date(),
  };

  const mockPreferences: Partial<UserNotificationPreferences> = {
    id: 'test-preferences-id',
    businessId: 'test-business-id',
    userId: 'test-user-id',
    preferences: {
      enabled: true,
      bookingReminders: true,
      bookingCancellations: true,
      bookingUpdates: true,
      bookingCreated: true,
      emergencyAlerts: true,
      reminderTiming: 60,
      showBadgeCount: true,
      autoMarkReadOnView: false,
    },
  };

  beforeEach(async () => {
    const mockNotificationRepository = {
      create: jest.fn(),
      save: jest.fn(),
      findAndCount: jest.fn(),
      findOne: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const mockPreferencesRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InAppNotificationService,
        {
          provide: getRepositoryToken(InAppNotification),
          useValue: mockNotificationRepository,
        },
        {
          provide: getRepositoryToken(UserNotificationPreferences),
          useValue: mockPreferencesRepository,
        },
      ],
    }).compile();

    service = module.get<InAppNotificationService>(InAppNotificationService);
    notificationRepository = module.get(getRepositoryToken(InAppNotification));
    preferencesRepository = module.get(
      getRepositoryToken(UserNotificationPreferences),
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createNotification', () => {
    it('should create a notification successfully', async () => {
      const createRequest: CreateNotificationRequest = {
        businessId: 'test-business-id',
        userId: 'test-user-id',
        type: NotificationType.BOOKING_CREATED,
        title: 'Test Notification',
        message: 'Test message',
      };

      notificationRepository.create.mockReturnValue(
        mockNotification as InAppNotification,
      );
      notificationRepository.save.mockResolvedValue(
        mockNotification as InAppNotification,
      );

      const result = await service.createNotification(createRequest);

      expect(notificationRepository.create).toHaveBeenCalledWith({
        businessId: createRequest.businessId,
        userId: createRequest.userId,
        type: createRequest.type,
        title: createRequest.title,
        message: createRequest.message,
        data: undefined,
        bookingId: undefined,
        customerId: undefined,
        read: false,
      });
      expect(notificationRepository.save).toHaveBeenCalledWith(
        mockNotification,
      );
      expect(result).toEqual(mockNotification);
    });

    it('should throw BadRequestException for missing required fields', async () => {
      const createRequest: Partial<CreateNotificationRequest> = {
        businessId: 'test-business-id',
        // Missing required fields
      };

      await expect(service.createNotification(createRequest)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('getNotifications', () => {
    it('should get notifications with filters', async () => {
      const filters: NotificationFilters = {
        businessId: 'test-business-id',
        userId: 'test-user-id',
        currentWeekOnly: false,
        limit: 10,
        offset: 0,
      };

      const notifications = [mockNotification];
      const totalCount = 1;
      const unreadCount = 1;

      notificationRepository.findAndCount.mockResolvedValue([
        notifications as InAppNotification[],
        totalCount,
      ]);
      notificationRepository.count.mockResolvedValue(unreadCount);

      const result = await service.getNotifications(filters);

      expect(result).toEqual({
        notifications,
        unreadCount,
        totalCount,
        hasMore: false,
      });
    });

    it('should apply current week filter when requested', async () => {
      const filters: NotificationFilters = {
        businessId: 'test-business-id',
        userId: 'test-user-id',
        currentWeekOnly: true,
      };

      notificationRepository.findAndCount.mockResolvedValue([[], 0]);
      notificationRepository.count.mockResolvedValue(0);

      await service.getNotifications(filters);

      expect(notificationRepository.findAndCount).toHaveBeenCalledWith({
        where: expect.objectContaining({
          businessId: filters.businessId,
          userId: filters.userId,
          createdAt: expect.any(Object), // Between object for week range
        }),
        order: { createdAt: 'DESC' },
        take: 50,
        skip: 0,
        relations: ['business', 'user', 'booking'],
      });
    });

    it('should throw BadRequestException for missing required parameters', async () => {
      const filters: Partial<NotificationFilters> = {
        businessId: 'test-business-id',
        // Missing userId
      };

      await expect(service.getNotifications(filters)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('markAsRead', () => {
    it('should mark notification as read', async () => {
      const notificationId = 'test-notification-id';
      const userId = 'test-user-id';
      const unreadNotification = { ...mockNotification, read: false };

      notificationRepository.findOne.mockResolvedValue(
        unreadNotification as InAppNotification,
      );
      notificationRepository.save.mockResolvedValue(
        unreadNotification as InAppNotification,
      );

      await service.markAsRead(notificationId, userId);

      expect(notificationRepository.findOne).toHaveBeenCalledWith({
        where: { id: notificationId, userId },
      });
      expect(notificationRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          read: true,
          readAt: expect.any(Date),
        }),
      );
    });

    it('should throw NotFoundException for non-existent notification', async () => {
      const notificationId = 'non-existent-id';
      const userId = 'test-user-id';

      notificationRepository.findOne.mockResolvedValue(null);

      await expect(service.markAsRead(notificationId, userId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should not update already read notification', async () => {
      const notificationId = 'test-notification-id';
      const userId = 'test-user-id';
      const readNotification = { ...mockNotification, read: true };

      notificationRepository.findOne.mockResolvedValue(
        readNotification as InAppNotification,
      );

      await service.markAsRead(notificationId, userId);

      expect(notificationRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all unread notifications as read', async () => {
      const businessId = 'test-business-id';
      const userId = 'test-user-id';

      notificationRepository.update.mockResolvedValue({ affected: 2 } as any);

      await service.markAllAsRead(businessId, userId);

      expect(notificationRepository.update).toHaveBeenCalledWith(
        {
          businessId,
          userId,
          read: false,
        },
        {
          read: true,
          readAt: expect.any(Date),
        },
      );
    });
  });

  describe('deleteNotification', () => {
    it('should delete notification successfully', async () => {
      const notificationId = 'test-notification-id';
      const userId = 'test-user-id';

      notificationRepository.delete.mockResolvedValue({ affected: 1 } as any);

      await service.deleteNotification(notificationId, userId);

      expect(notificationRepository.delete).toHaveBeenCalledWith({
        id: notificationId,
        userId,
      });
    });

    it('should throw NotFoundException when notification not found', async () => {
      const notificationId = 'non-existent-id';
      const userId = 'test-user-id';

      notificationRepository.delete.mockResolvedValue({ affected: 0 } as any);

      await expect(
        service.deleteNotification(notificationId, userId),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('getUnreadCount', () => {
    it('should return unread count', async () => {
      const businessId = 'test-business-id';
      const userId = 'test-user-id';
      const expectedCount = 5;

      notificationRepository.count.mockResolvedValue(expectedCount);

      const result = await service.getUnreadCount(businessId, userId);

      expect(result).toBe(expectedCount);
      expect(notificationRepository.count).toHaveBeenCalledWith({
        where: {
          businessId,
          userId,
          read: false,
        },
      });
    });
  });

  describe('getUserPreferences', () => {
    it('should return user preferences when they exist', async () => {
      const businessId = 'test-business-id';
      const userId = 'test-user-id';

      preferencesRepository.findOne.mockResolvedValue(
        mockPreferences as UserNotificationPreferences,
      );

      const result = await service.getUserPreferences(businessId, userId);

      expect(result).toEqual(mockPreferences.preferences);
    });

    it('should return default preferences when none exist', async () => {
      const businessId = 'test-business-id';
      const userId = 'test-user-id';

      preferencesRepository.findOne.mockResolvedValue(null);

      const result = await service.getUserPreferences(businessId, userId);

      expect(result).toEqual({
        enabled: true,
        bookingReminders: true,
        bookingCancellations: true,
        bookingUpdates: true,
        bookingCreated: true,
        emergencyAlerts: true,
        reminderTiming: 60,
        showBadgeCount: true,
        autoMarkReadOnView: false,
      });
    });
  });

  describe('updateUserPreferences', () => {
    it('should update existing preferences', async () => {
      const businessId = 'test-business-id';
      const userId = 'test-user-id';
      const newPreferences = {
        ...mockPreferences.preferences!,
        enabled: false,
      };

      preferencesRepository.findOne.mockResolvedValue(
        mockPreferences as UserNotificationPreferences,
      );
      preferencesRepository.save.mockResolvedValue(
        mockPreferences as UserNotificationPreferences,
      );

      await service.updateUserPreferences(businessId, userId, newPreferences);

      expect(preferencesRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          preferences: newPreferences,
        }),
      );
    });

    it('should create new preferences when none exist', async () => {
      const businessId = 'test-business-id';
      const userId = 'test-user-id';
      const newPreferences = mockPreferences.preferences!;

      preferencesRepository.findOne.mockResolvedValue(null);
      preferencesRepository.create.mockReturnValue(
        mockPreferences as UserNotificationPreferences,
      );
      preferencesRepository.save.mockResolvedValue(
        mockPreferences as UserNotificationPreferences,
      );

      await service.updateUserPreferences(businessId, userId, newPreferences);

      expect(preferencesRepository.create).toHaveBeenCalledWith({
        businessId,
        userId,
        preferences: newPreferences,
      });
      expect(preferencesRepository.save).toHaveBeenCalled();
    });
  });

  describe('week filtering utilities', () => {
    it('should correctly identify current week dates', () => {
      const today = new Date();
      const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      expect(service.isInCurrentWeek(today)).toBe(true);
      expect(service.isInCurrentWeek(lastWeek)).toBe(false);
    });

    it('should filter notifications to current week only', () => {
      const thisWeekNotification = {
        ...mockNotification,
        id: '1',
        createdAt: new Date(),
      };
      const lastWeekNotification = {
        ...mockNotification,
        id: '2',
        createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      };

      const notifications = [
        thisWeekNotification,
        lastWeekNotification,
      ] as InAppNotification[];
      const filtered = service.filterCurrentWeekNotifications(notifications);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('1');
    });
  });

  describe('cleanupOldNotifications', () => {
    it('should delete notifications older than current week', async () => {
      notificationRepository.delete.mockResolvedValue({ affected: 5 } as any);

      await service.cleanupOldNotifications();

      expect(notificationRepository.delete).toHaveBeenCalledWith({
        createdAt: expect.any(Object), // Between object
      });
    });
  });
});
