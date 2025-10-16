import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { InAppNotificationController } from './in-app-notification.controller';
import {
  InAppNotificationService,
  CreateNotificationRequest,
  NotificationFilters,
} from '../services/in-app-notification.service';
import { NotificationType, InAppNotificationPreferences } from '../entities';

describe('InAppNotificationController', () => {
  let controller: InAppNotificationController;
  let service: jest.Mocked<InAppNotificationService>;

  const mockUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    role: 'business_owner',
  };

  const mockRequest = {
    user: mockUser,
  };

  const mockNotificationResponse = {
    notifications: [],
    unreadCount: 0,
    totalCount: 0,
    hasMore: false,
  };

  const mockPreferences: InAppNotificationPreferences = {
    enabled: true, // Set to true for testing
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
    const mockService = {
      getNotifications: jest.fn(),
      getUnreadCount: jest.fn(),
      createNotification: jest.fn(),
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      getUserPreferences: jest.fn(),
      updateUserPreferences: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [InAppNotificationController],
      providers: [
        {
          provide: InAppNotificationService,
          useValue: mockService,
        },
      ],
    }).compile();

    controller = module.get<InAppNotificationController>(
      InAppNotificationController,
    );
    service = module.get(InAppNotificationService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getNotifications', () => {
    it('should get notifications with filters', async () => {
      const query = {
        businessId: 'test-business-id',
        currentWeekOnly: 'true',
        unreadOnly: 'false',
        limit: '10',
        offset: '0',
      };

      service.getNotifications.mockResolvedValue(mockNotificationResponse);

      const result = await controller.getNotifications(query, mockRequest);

      expect(service.getNotifications).toHaveBeenCalledWith({
        businessId: 'test-business-id',
        userId: mockUser.id,
        currentWeekOnly: true,
        unreadOnly: false,
        type: undefined,
        limit: 10,
        offset: 0,
      });
      expect(result).toEqual(mockNotificationResponse);
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      const query = {} as any;

      await expect(
        controller.getNotifications(query, mockRequest),
      ).rejects.toThrow(BadRequestException);
    });

    it('should handle optional query parameters', async () => {
      const query = {
        businessId: 'test-business-id',
        type: NotificationType.BOOKING_CREATED,
      };

      service.getNotifications.mockResolvedValue(mockNotificationResponse);

      await controller.getNotifications(query, mockRequest);

      expect(service.getNotifications).toHaveBeenCalledWith({
        businessId: 'test-business-id',
        userId: mockUser.id,
        currentWeekOnly: false,
        unreadOnly: false,
        type: NotificationType.BOOKING_CREATED,
        limit: undefined,
        offset: undefined,
      });
    });
  });

  describe('getUnreadCount', () => {
    it('should get unread count', async () => {
      const businessId = 'test-business-id';
      const expectedCount = 5;

      service.getUnreadCount.mockResolvedValue(expectedCount);

      const result = await controller.getUnreadCount(businessId, mockRequest);

      expect(service.getUnreadCount).toHaveBeenCalledWith(
        businessId,
        mockUser.id,
      );
      expect(result).toEqual({ count: expectedCount });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      await expect(controller.getUnreadCount('', mockRequest)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('createNotification', () => {
    it('should create notification', async () => {
      const createRequest: CreateNotificationRequest = {
        businessId: 'test-business-id',
        type: NotificationType.BOOKING_CREATED,
        title: 'Test Notification',
        message: 'Test message',
      };

      const mockNotification = { id: 'test-id', ...createRequest };
      service.createNotification.mockResolvedValue(mockNotification);

      const result = await controller.createNotification(
        createRequest,
        mockRequest,
      );

      expect(service.createNotification).toHaveBeenCalledWith({
        ...createRequest,
        userId: mockUser.id,
      });
      expect(result).toEqual(mockNotification);
    });

    it('should use provided userId if specified', async () => {
      const createRequest: CreateNotificationRequest = {
        businessId: 'test-business-id',
        userId: 'specific-user-id',
        type: NotificationType.BOOKING_CREATED,
        title: 'Test Notification',
        message: 'Test message',
      };

      const mockNotification = { id: 'test-id', ...createRequest };
      service.createNotification.mockResolvedValue(mockNotification);

      await controller.createNotification(createRequest, mockRequest);

      expect(service.createNotification).toHaveBeenCalledWith(createRequest);
    });
  });

  describe('markAsRead', () => {
    it('should mark notification as read', async () => {
      const notificationId = 'test-notification-id';
      const body = { read: true };

      service.markAsRead.mockResolvedValue();

      const result = await controller.markAsRead(
        notificationId,
        body,
        mockRequest,
      );

      expect(service.markAsRead).toHaveBeenCalledWith(
        notificationId,
        mockUser.id,
      );
      expect(result).toEqual({ success: true });
    });

    it('should not call service when read is false', async () => {
      const notificationId = 'test-notification-id';
      const body = { read: false };

      const result = await controller.markAsRead(
        notificationId,
        body,
        mockRequest,
      );

      expect(service.markAsRead).not.toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read', async () => {
      const body = { businessId: 'test-business-id' };

      service.markAllAsRead.mockResolvedValue();

      const result = await controller.markAllAsRead(body, mockRequest);

      expect(service.markAllAsRead).toHaveBeenCalledWith(
        body.businessId,
        mockUser.id,
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      const body = {} as any;

      await expect(controller.markAllAsRead(body, mockRequest)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('deleteNotification', () => {
    it('should delete notification', async () => {
      const notificationId = 'test-notification-id';

      service.deleteNotification.mockResolvedValue();

      const result = await controller.deleteNotification(
        notificationId,
        mockRequest,
      );

      expect(service.deleteNotification).toHaveBeenCalledWith(
        notificationId,
        mockUser.id,
      );
      expect(result).toEqual({ success: true });
    });
  });

  describe('getPreferences', () => {
    it('should get user preferences', async () => {
      const businessId = 'test-business-id';

      service.getUserPreferences.mockResolvedValue(mockPreferences);

      const result = await controller.getPreferences(businessId, mockRequest);

      expect(service.getUserPreferences).toHaveBeenCalledWith(
        businessId,
        mockUser.id,
      );
      expect(result).toEqual({ preferences: mockPreferences });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      await expect(controller.getPreferences('', mockRequest)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('updatePreferences', () => {
    it('should update user preferences', async () => {
      const body = {
        businessId: 'test-business-id',
        preferences: mockPreferences,
      };

      service.updateUserPreferences.mockResolvedValue();

      const result = await controller.updatePreferences(body, mockRequest);

      expect(service.updateUserPreferences).toHaveBeenCalledWith(
        body.businessId,
        mockUser.id,
        body.preferences,
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      const body = { preferences: mockPreferences } as any;

      await expect(
        controller.updatePreferences(body, mockRequest),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when preferences are missing', async () => {
      const body = { businessId: 'test-business-id' } as any;

      await expect(
        controller.updatePreferences(body, mockRequest),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
