/**
 * Comprehensive Backend Notification Tests
 * Complete test suite for backend notification functionality
 */

import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InAppNotificationService } from '../services/in-app-notification.service';
import {
  InAppNotification,
  UserNotificationPreferences,
  NotificationType,
} from '../entities';
import { WeekFilterService } from '../../common/services/week-filter-service';

describe('Comprehensive Backend Notification Tests', () => {
  let service: InAppNotificationService;
  let notificationRepository: jest.Mocked<Repository<InAppNotification>>;
  let preferencesRepository: jest.Mocked<
    Repository<UserNotificationPreferences>
  >;
  let weekFilterService: WeekFilterService;

  const mockUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    role: 'business_owner',
  };

  const mockBusiness = {
    id: 'test-business-id',
    name: 'Test Business',
  };

  beforeEach(async () => {
    const mockNotificationRepository = {
      create: jest.fn(),
      save: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      findAndCount: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      createQueryBuilder: jest.fn(() => ({
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        getMany: jest.fn(),
        getCount: jest.fn(),
        getManyAndCount: jest.fn(),
      })),
    };

    const mockPreferencesRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InAppNotificationService,
        WeekFilterService,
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
    weekFilterService = module.get<WeekFilterService>(WeekFilterService);
    notificationRepository = module.get(getRepositoryToken(InAppNotification));
    preferencesRepository = module.get(
      getRepositoryToken(UserNotificationPreferences),
    );
  });

  describe('Notification Creation', () => {
    it('should create notification with all required fields', async () => {
      const createRequest = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
        type: NotificationType.BOOKING_CREATED,
        title: 'Test Notification',
        message: 'Test message',
        data: { customerName: 'John Doe' },
        bookingId: 'booking-123',
        customerId: 'customer-456',
      };

      const mockNotification = {
        id: 'notification-123',
        ...createRequest,
        read: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      notificationRepository.create.mockReturnValue(mockNotification as any);
      notificationRepository.save.mockResolvedValue(mockNotification as any);

      const result = await service.createNotification(createRequest);

      expect(notificationRepository.create).toHaveBeenCalledWith({
        businessId: createRequest.businessId,
        userId: createRequest.userId,
        type: createRequest.type,
        title: createRequest.title,
        message: createRequest.message,
        data: createRequest.data,
        bookingId: createRequest.bookingId,
        customerId: createRequest.customerId,
        read: false,
      });

      expect(result).toEqual(mockNotification);
    });

    it('should create notification with minimal required fields', async () => {
      const createRequest = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
        type: NotificationType.BOOKING_REMINDER,
        title: 'Minimal Notification',
        message: 'Minimal message',
      };

      const mockNotification = {
        id: 'notification-minimal',
        ...createRequest,
        read: false,
        createdAt: new Date(),
      };

      notificationRepository.create.mockReturnValue(mockNotification as any);
      notificationRepository.save.mockResolvedValue(mockNotification as any);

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

      expect(result).toEqual(mockNotification);
    });

    it('should validate required fields', async () => {
      const invalidRequest = {
        businessId: '',
        userId: mockUser.id,
        type: NotificationType.BOOKING_CREATED,
        title: '',
        message: 'Test message',
      };

      await expect(
        service.createNotification(invalidRequest),
      ).rejects.toThrow();
    });
  });

  describe('Notification Retrieval', () => {
    it('should get notifications with basic filters', async () => {
      const mockNotifications = [
        {
          id: '1',
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'Test 1',
          message: 'Message 1',
          read: false,
          createdAt: new Date(),
        },
        {
          id: '2',
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_CREATED,
          title: 'Test 2',
          message: 'Message 2',
          read: true,
          createdAt: new Date(),
        },
      ];

      notificationRepository.findAndCount.mockResolvedValue([
        mockNotifications as any,
        2,
      ]);
      notificationRepository.count.mockResolvedValue(1); // 1 unread

      const result = await service.getNotifications({
        businessId: mockBusiness.id,
        userId: mockUser.id,
        currentWeekOnly: false,
      });

      expect(result).toEqual({
        notifications: mockNotifications,
        unreadCount: 1,
        totalCount: 2,
        hasMore: false,
      });
    });

    it('should apply current week filter', async () => {
      const filters = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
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

    it('should apply pagination', async () => {
      const filters = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
        currentWeekOnly: false,
        limit: 10,
        offset: 20,
      };

      notificationRepository.findAndCount.mockResolvedValue([[], 0]);
      notificationRepository.count.mockResolvedValue(0);

      await service.getNotifications(filters);

      expect(notificationRepository.findAndCount).toHaveBeenCalledWith({
        where: expect.objectContaining({
          businessId: filters.businessId,
          userId: filters.userId,
        }),
        order: { createdAt: 'DESC' },
        take: 10,
        skip: 20,
        relations: ['business', 'user', 'booking'],
      });
    });

    it('should filter by notification type', async () => {
      const filters = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
        currentWeekOnly: false,
        type: NotificationType.BOOKING_REMINDER,
      };

      notificationRepository.findAndCount.mockResolvedValue([[], 0]);
      notificationRepository.count.mockResolvedValue(0);

      await service.getNotifications(filters);

      expect(notificationRepository.findAndCount).toHaveBeenCalledWith({
        where: expect.objectContaining({
          businessId: filters.businessId,
          userId: filters.userId,
          type: NotificationType.BOOKING_REMINDER,
        }),
        order: { createdAt: 'DESC' },
        take: 50,
        skip: 0,
        relations: ['business', 'user', 'booking'],
      });
    });

    it('should filter unread only', async () => {
      const filters = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
        currentWeekOnly: false,
        unreadOnly: true,
      };

      notificationRepository.findAndCount.mockResolvedValue([[], 0]);
      notificationRepository.count.mockResolvedValue(0);

      await service.getNotifications(filters);

      expect(notificationRepository.findAndCount).toHaveBeenCalledWith({
        where: expect.objectContaining({
          businessId: filters.businessId,
          userId: filters.userId,
          read: false,
        }),
        order: { createdAt: 'DESC' },
        take: 50,
        skip: 0,
        relations: ['business', 'user', 'booking'],
      });
    });
  });

  describe('Notification Status Management', () => {
    it('should mark notification as read', async () => {
      const notificationId = 'test-notification';
      const mockNotification = {
        id: notificationId,
        businessId: mockBusiness.id,
        userId: mockUser.id,
        read: false,
        readAt: null,
      };

      notificationRepository.findOne.mockResolvedValue(mockNotification as any);
      notificationRepository.save.mockResolvedValue({
        ...mockNotification,
        read: true,
        readAt: expect.any(Date),
      } as any);

      await service.markAsRead(notificationId, mockUser.id);

      expect(notificationRepository.findOne).toHaveBeenCalledWith({
        where: { id: notificationId, userId: mockUser.id },
      });

      expect(notificationRepository.save).toHaveBeenCalledWith(
        expect.objectContaining({
          read: true,
          readAt: expect.any(Date),
        }),
      );
    });

    it('should not update already read notification', async () => {
      const notificationId = 'test-notification';
      const mockNotification = {
        id: notificationId,
        read: true,
        readAt: new Date(),
      };

      notificationRepository.findOne.mockResolvedValue(mockNotification as any);

      await service.markAsRead(notificationId, mockUser.id);

      expect(notificationRepository.save).not.toHaveBeenCalled();
    });

    it('should throw error for non-existent notification', async () => {
      notificationRepository.findOne.mockResolvedValue(null);

      await expect(
        service.markAsRead('non-existent', mockUser.id),
      ).rejects.toThrow();
    });

    it('should mark all notifications as read', async () => {
      notificationRepository.update.mockResolvedValue({ affected: 3 } as any);

      await service.markAllAsRead(mockBusiness.id, mockUser.id);

      expect(notificationRepository.update).toHaveBeenCalledWith(
        {
          businessId: mockBusiness.id,
          userId: mockUser.id,
          read: false,
        },
        {
          read: true,
          readAt: expect.any(Date),
        },
      );
    });
  });

  describe('Notification Deletion', () => {
    it('should delete notification successfully', async () => {
      notificationRepository.delete.mockResolvedValue({ affected: 1 } as any);

      await service.deleteNotification('test-notification', mockUser.id);

      expect(notificationRepository.delete).toHaveBeenCalledWith({
        id: 'test-notification',
        userId: mockUser.id,
      });
    });

    it('should throw error when notification not found for deletion', async () => {
      notificationRepository.delete.mockResolvedValue({ affected: 0 } as any);

      await expect(
        service.deleteNotification('non-existent', mockUser.id),
      ).rejects.toThrow();
    });
  });

  describe('Unread Count Management', () => {
    it('should return correct unread count', async () => {
      notificationRepository.count.mockResolvedValue(5);

      const count = await service.getUnreadCount(mockBusiness.id, mockUser.id);

      expect(count).toBe(5);
      expect(notificationRepository.count).toHaveBeenCalledWith({
        where: {
          businessId: mockBusiness.id,
          userId: mockUser.id,
          read: false,
        },
      });
    });

    it('should return zero for no unread notifications', async () => {
      notificationRepository.count.mockResolvedValue(0);

      const count = await service.getUnreadCount(mockBusiness.id, mockUser.id);

      expect(count).toBe(0);
    });
  });

  describe('User Preferences Management', () => {
    const mockPreferences = {
      enabled: true,
      bookingReminders: true,
      bookingCancellations: true,
      bookingUpdates: true,
      bookingCreated: true,
      emergencyAlerts: true,
      reminderTiming: 60,
      showBadgeCount: true,
      autoMarkReadOnView: false,
    };

    it('should return existing user preferences', async () => {
      const mockPreferenceEntity = {
        id: 'pref-123',
        businessId: mockBusiness.id,
        userId: mockUser.id,
        preferences: mockPreferences,
      };

      preferencesRepository.findOne.mockResolvedValue(
        mockPreferenceEntity as any,
      );

      const result = await service.getUserPreferences(
        mockBusiness.id,
        mockUser.id,
      );

      expect(result).toEqual(mockPreferences);
      expect(preferencesRepository.findOne).toHaveBeenCalledWith({
        where: { businessId: mockBusiness.id, userId: mockUser.id },
      });
    });

    it('should return default preferences when none exist', async () => {
      preferencesRepository.findOne.mockResolvedValue(null);

      const result = await service.getUserPreferences(
        mockBusiness.id,
        mockUser.id,
      );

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

    it('should update existing preferences', async () => {
      const existingPreferences = {
        id: 'pref-123',
        businessId: mockBusiness.id,
        userId: mockUser.id,
        preferences: mockPreferences,
      };

      const newPreferences = {
        ...mockPreferences,
        enabled: false,
        reminderTiming: 30,
      };

      preferencesRepository.findOne.mockResolvedValue(
        existingPreferences as any,
      );
      preferencesRepository.save.mockResolvedValue({
        ...existingPreferences,
        preferences: newPreferences,
      } as any);

      await service.updateUserPreferences(
        mockBusiness.id,
        mockUser.id,
        newPreferences,
      );

      expect(preferencesRepository.save).toHaveBeenCalledWith({
        ...existingPreferences,
        preferences: newPreferences,
      });
    });

    it('should create new preferences when none exist', async () => {
      const newPreferences = mockPreferences;

      preferencesRepository.findOne.mockResolvedValue(null);
      preferencesRepository.create.mockReturnValue({
        businessId: mockBusiness.id,
        userId: mockUser.id,
        preferences: newPreferences,
      } as any);
      preferencesRepository.save.mockResolvedValue({
        id: 'new-pref-123',
        businessId: mockBusiness.id,
        userId: mockUser.id,
        preferences: newPreferences,
      } as any);

      await service.updateUserPreferences(
        mockBusiness.id,
        mockUser.id,
        newPreferences,
      );

      expect(preferencesRepository.create).toHaveBeenCalledWith({
        businessId: mockBusiness.id,
        userId: mockUser.id,
        preferences: newPreferences,
      });
      expect(preferencesRepository.save).toHaveBeenCalled();
    });
  });

  describe('Week Filtering Utilities', () => {
    it('should correctly identify current week dates', () => {
      const today = new Date();
      const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      expect(service.isInCurrentWeek(today)).toBe(true);
      expect(service.isInCurrentWeek(lastWeek)).toBe(false);
    });

    it('should filter notifications to current week', () => {
      const thisWeekNotification = {
        id: '1',
        createdAt: new Date(),
      };
      const lastWeekNotification = {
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

    it('should get current week range', () => {
      const weekRange = service.getCurrentWeek();

      expect(weekRange.startDate).toBeInstanceOf(Date);
      expect(weekRange.endDate).toBeInstanceOf(Date);
      expect(weekRange.endDate.getTime()).toBeGreaterThan(
        weekRange.startDate.getTime(),
      );
    });
  });

  describe('Cleanup Operations', () => {
    it('should cleanup old notifications', async () => {
      notificationRepository.delete.mockResolvedValue({ affected: 10 } as any);

      await service.cleanupOldNotifications();

      expect(notificationRepository.delete).toHaveBeenCalledWith({
        createdAt: expect.any(Object), // LessThan object
      });
    });

    it('should handle cleanup with no old notifications', async () => {
      notificationRepository.delete.mockResolvedValue({ affected: 0 } as any);

      await service.cleanupOldNotifications();

      expect(notificationRepository.delete).toHaveBeenCalled();
    });
  });

  describe('Business Isolation', () => {
    it('should isolate notifications by business', async () => {
      const business1Notifications = [
        { id: '1', businessId: 'business-1', userId: mockUser.id },
        { id: '2', businessId: 'business-1', userId: mockUser.id },
      ];

      notificationRepository.findAndCount.mockResolvedValue([
        business1Notifications as any,
        2,
      ]);
      notificationRepository.count.mockResolvedValue(1);

      const result = await service.getNotifications({
        businessId: 'business-1',
        userId: mockUser.id,
        currentWeekOnly: false,
      });

      expect(result.notifications).toHaveLength(2);
      expect(
        result.notifications.every((n) => n.businessId === 'business-1'),
      ).toBe(true);
    });

    it('should isolate preferences by business', async () => {
      const business1Preferences = {
        businessId: 'business-1',
        userId: mockUser.id,
        preferences: { enabled: true, reminderTiming: 30 },
      };

      preferencesRepository.findOne.mockResolvedValue(
        business1Preferences as any,
      );

      const result = await service.getUserPreferences(
        'business-1',
        mockUser.id,
      );

      expect(result.reminderTiming).toBe(30);
      expect(preferencesRepository.findOne).toHaveBeenCalledWith({
        where: { businessId: 'business-1', userId: mockUser.id },
      });
    });

    it('should not affect other businesses when updating preferences', async () => {
      const business1Preferences = {
        id: 'pref-1',
        businessId: 'business-1',
        userId: mockUser.id,
        preferences: { enabled: true, reminderTiming: 30 },
      };

      preferencesRepository.findOne.mockResolvedValue(
        business1Preferences as any,
      );
      preferencesRepository.save.mockResolvedValue(business1Preferences as any);

      await service.updateUserPreferences('business-1', mockUser.id, {
        enabled: false,
      });

      expect(preferencesRepository.findOne).toHaveBeenCalledWith({
        where: { businessId: 'business-1', userId: mockUser.id },
      });

      // Should not affect business-2 preferences
      expect(preferencesRepository.findOne).not.toHaveBeenCalledWith({
        where: { businessId: 'business-2', userId: mockUser.id },
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle database connection errors', async () => {
      notificationRepository.findAndCount.mockRejectedValue(
        new Error('Database connection failed'),
      );

      await expect(
        service.getNotifications({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          currentWeekOnly: false,
        }),
      ).rejects.toThrow('Database connection failed');
    });

    it('should handle invalid notification IDs', async () => {
      notificationRepository.findOne.mockResolvedValue(null);

      await expect(
        service.markAsRead('invalid-id', mockUser.id),
      ).rejects.toThrow();
    });

    it('should handle repository save errors', async () => {
      const createRequest = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
        type: NotificationType.BOOKING_CREATED,
        title: 'Test',
        message: 'Test message',
      };

      notificationRepository.create.mockReturnValue({} as any);
      notificationRepository.save.mockRejectedValue(new Error('Save failed'));

      await expect(service.createNotification(createRequest)).rejects.toThrow(
        'Save failed',
      );
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle large result sets efficiently', async () => {
      const largeNotificationSet = Array.from({ length: 1000 }, (_, i) => ({
        id: `notification-${i}`,
        businessId: mockBusiness.id,
        userId: mockUser.id,
        title: `Notification ${i}`,
        message: `Message ${i}`,
        read: i % 3 === 0,
        createdAt: new Date(Date.now() - i * 60000),
      }));

      notificationRepository.findAndCount.mockResolvedValue([
        largeNotificationSet as any,
        1000,
      ]);
      notificationRepository.count.mockResolvedValue(667); // ~2/3 unread

      const startTime = Date.now();
      const result = await service.getNotifications({
        businessId: mockBusiness.id,
        userId: mockUser.id,
        currentWeekOnly: false,
        limit: 50,
      });
      const endTime = Date.now();

      expect(endTime - startTime).toBeLessThan(100); // Should complete quickly
      expect(result.totalCount).toBe(1000);
      expect(result.unreadCount).toBe(667);
    });

    it('should handle concurrent operations', async () => {
      const notificationId = 'concurrent-test';
      const mockNotification = {
        id: notificationId,
        read: false,
        readAt: null,
      };

      notificationRepository.findOne.mockResolvedValue(mockNotification as any);
      notificationRepository.save.mockResolvedValue({
        ...mockNotification,
        read: true,
        readAt: new Date(),
      } as any);

      // Simulate concurrent mark as read operations
      const promises = Array.from({ length: 10 }, () =>
        service.markAsRead(notificationId, mockUser.id),
      );

      await Promise.all(promises);

      // Should handle all concurrent operations
      expect(notificationRepository.findOne).toHaveBeenCalledTimes(10);
    });
  });

  describe('Data Validation', () => {
    it('should validate notification type', async () => {
      const invalidRequest = {
        businessId: mockBusiness.id,
        userId: mockUser.id,
        type: 'invalid_type' as any,
        title: 'Test',
        message: 'Test message',
      };

      await expect(
        service.createNotification(invalidRequest),
      ).rejects.toThrow();
    });

    it('should validate business and user IDs', async () => {
      const invalidRequest = {
        businessId: '',
        userId: '',
        type: NotificationType.BOOKING_CREATED,
        title: 'Test',
        message: 'Test message',
      };

      await expect(
        service.createNotification(invalidRequest),
      ).rejects.toThrow();
    });

    it('should validate preference values', async () => {
      const invalidPreferences = {
        enabled: 'not-boolean' as any,
        reminderTiming: 'not-number' as any,
      };

      await expect(
        service.updateUserPreferences(
          mockBusiness.id,
          mockUser.id,
          invalidPreferences,
        ),
      ).rejects.toThrow();
    });
  });
});
