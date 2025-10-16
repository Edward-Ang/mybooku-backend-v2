import { Test, TestingModule } from '@nestjs/testing';
import { InAppNotificationController } from '../in-app-notification.controller';
import { InAppNotificationService } from '../in-app-notification.service';
import { NotificationType } from '../entities';

describe('Notification API Endpoints', () => {
  let controller: InAppNotificationController;
  let service: InAppNotificationService;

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

  const mockRequest = {
    user: {
      id: 'user-123',
      email: 'test@example.com',
      role: 'business_owner',
    },
  };

  beforeEach(async () => {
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
    service = module.get<InAppNotificationService>(InAppNotificationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/notifications', () => {
    it('should call service with correct filters including week filtering', async () => {
      const mockResponse = {
        notifications: [],
        unreadCount: 0,
        totalCount: 0,
        hasMore: false,
      };
      mockService.getNotifications.mockResolvedValue(mockResponse);

      const query = {
        businessId: 'business-123',
        currentWeekOnly: 'true',
        unreadOnly: 'false',
        limit: '10',
        offset: '0',
      };

      const result = await controller.getNotifications(query, mockRequest);

      expect(mockService.getNotifications).toHaveBeenCalledWith({
        businessId: 'business-123',
        userId: 'user-123',
        currentWeekOnly: true,
        unreadOnly: false,
        type: undefined,
        limit: 10,
        offset: 0,
      });
      expect(result).toEqual(mockResponse);
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      const query = {} as any;

      await expect(
        controller.getNotifications(query, mockRequest),
      ).rejects.toThrow('businessId query parameter is required');
    });
  });

  describe('GET /api/notifications/unread-count', () => {
    it('should return unread count for business', async () => {
      mockService.getUnreadCount.mockResolvedValue(5);

      const result = await controller.getUnreadCount(
        'business-123',
        mockRequest,
      );

      expect(mockService.getUnreadCount).toHaveBeenCalledWith(
        'business-123',
        'user-123',
      );
      expect(result).toEqual({ count: 5 });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      await expect(controller.getUnreadCount('', mockRequest)).rejects.toThrow(
        'businessId query parameter is required',
      );
    });
  });

  describe('POST /api/notifications', () => {
    it('should create notification with provided userId', async () => {
      const createRequest = {
        businessId: 'business-123',
        userId: 'specific-user-123',
        type: NotificationType.BOOKING_REMINDER,
        title: 'Test Notification',
        message: 'Test message',
      };

      const mockNotification = { id: 'notification-123', ...createRequest };
      mockService.createNotification.mockResolvedValue(mockNotification);

      const result = await controller.createNotification(
        createRequest,
        mockRequest,
      );

      expect(mockService.createNotification).toHaveBeenCalledWith(
        createRequest,
      );
      expect(result).toEqual(mockNotification);
    });

    it('should use authenticated user ID when userId not provided', async () => {
      const createRequest = {
        businessId: 'business-123',
        type: NotificationType.BOOKING_REMINDER,
        title: 'Test Notification',
        message: 'Test message',
      };

      const expectedRequest = { ...createRequest, userId: 'user-123' };
      const mockNotification = { id: 'notification-123', ...expectedRequest };
      mockService.createNotification.mockResolvedValue(mockNotification);

      await controller.createNotification(createRequest, mockRequest);

      expect(mockService.createNotification).toHaveBeenCalledWith(
        expectedRequest,
      );
    });
  });

  describe('PATCH /api/notifications/:id/read', () => {
    it('should mark notification as read when read is true', async () => {
      mockService.markAsRead.mockResolvedValue(undefined);

      const result = await controller.markAsRead(
        'notification-123',
        { read: true },
        mockRequest,
      );

      expect(mockService.markAsRead).toHaveBeenCalledWith(
        'notification-123',
        'user-123',
      );
      expect(result).toEqual({ success: true });
    });

    it('should not call service when read is false', async () => {
      const result = await controller.markAsRead(
        'notification-123',
        { read: false },
        mockRequest,
      );

      expect(mockService.markAsRead).not.toHaveBeenCalled();
      expect(result).toEqual({ success: true });
    });
  });

  describe('PATCH /api/notifications/mark-all-read', () => {
    it('should mark all notifications as read for business', async () => {
      mockService.markAllAsRead.mockResolvedValue(undefined);

      const result = await controller.markAllAsRead(
        { businessId: 'business-123' },
        mockRequest,
      );

      expect(mockService.markAllAsRead).toHaveBeenCalledWith(
        'business-123',
        'user-123',
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      await expect(
        controller.markAllAsRead({} as any, mockRequest),
      ).rejects.toThrow('businessId is required');
    });
  });

  describe('DELETE /api/notifications/:id', () => {
    it('should delete notification', async () => {
      mockService.deleteNotification.mockResolvedValue(undefined);

      const result = await controller.deleteNotification(
        'notification-123',
        mockRequest,
      );

      expect(mockService.deleteNotification).toHaveBeenCalledWith(
        'notification-123',
        'user-123',
      );
      expect(result).toEqual({ success: true });
    });
  });

  describe('GET /api/notifications/preferences', () => {
    it('should return user preferences for business', async () => {
      const mockPreferences = {
        enabled: true,
        bookingReminders: true,
        bookingCancellations: false,
        reminderTiming: 30,
      };
      mockService.getUserPreferences.mockResolvedValue(mockPreferences);

      const result = await controller.getPreferences(
        'business-123',
        mockRequest,
      );

      expect(mockService.getUserPreferences).toHaveBeenCalledWith(
        'business-123',
        'user-123',
      );
      expect(result).toEqual({ preferences: mockPreferences });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      await expect(controller.getPreferences('', mockRequest)).rejects.toThrow(
        'businessId query parameter is required',
      );
    });
  });

  describe('PUT /api/notifications/preferences', () => {
    it('should update user preferences', async () => {
      const preferences = {
        enabled: false,
        bookingReminders: false,
        bookingCancellations: true,
        bookingUpdates: true,
        bookingCreated: false,
        emergencyAlerts: true,
        reminderTiming: 15,
        showBadgeCount: false,
        autoMarkReadOnView: true,
      };

      mockService.updateUserPreferences.mockResolvedValue(undefined);

      const result = await controller.updatePreferences(
        { businessId: 'business-123', preferences },
        mockRequest,
      );

      expect(mockService.updateUserPreferences).toHaveBeenCalledWith(
        'business-123',
        'user-123',
        preferences,
      );
      expect(result).toEqual({ success: true });
    });

    it('should throw BadRequestException when businessId is missing', async () => {
      const preferences = {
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

      await expect(
        controller.updatePreferences({ preferences } as any, mockRequest),
      ).rejects.toThrow('businessId and preferences are required');
    });

    it('should throw BadRequestException when preferences are missing', async () => {
      await expect(
        controller.updatePreferences(
          { businessId: 'business-123' } as any,
          mockRequest,
        ),
      ).rejects.toThrow('businessId and preferences are required');
    });
  });

  describe('API Endpoint Coverage', () => {
    it('should have all required endpoints implemented', () => {
      // Verify all required endpoints from the task are implemented
      const controllerMethods = Object.getOwnPropertyNames(
        Object.getPrototypeOf(controller),
      );

      expect(controllerMethods).toContain('getNotifications'); // GET /api/notifications
      expect(controllerMethods).toContain('getUnreadCount'); // GET /api/notifications/unread-count
      expect(controllerMethods).toContain('markAsRead'); // PATCH /api/notifications/:id/read
      expect(controllerMethods).toContain('deleteNotification'); // DELETE /api/notifications/:id
      expect(controllerMethods).toContain('markAllAsRead'); // PATCH /api/notifications/mark-all-read
      expect(controllerMethods).toContain('getPreferences'); // GET /api/notifications/preferences
      expect(controllerMethods).toContain('updatePreferences'); // PUT /api/notifications/preferences
      expect(controllerMethods).toContain('createNotification'); // POST /api/notifications (bonus)
    });
  });

  describe('Week Filtering Implementation', () => {
    it('should support currentWeekOnly parameter', async () => {
      const mockResponse = {
        notifications: [],
        unreadCount: 0,
        totalCount: 0,
        hasMore: false,
      };
      mockService.getNotifications.mockResolvedValue(mockResponse);

      await controller.getNotifications(
        { businessId: 'business-123', currentWeekOnly: 'true' },
        mockRequest,
      );

      const callArgs = mockService.getNotifications.mock.calls[0][0];
      expect(callArgs.currentWeekOnly).toBe(true);
    });

    it('should default currentWeekOnly to false when not provided', async () => {
      const mockResponse = {
        notifications: [],
        unreadCount: 0,
        totalCount: 0,
        hasMore: false,
      };
      mockService.getNotifications.mockResolvedValue(mockResponse);

      await controller.getNotifications(
        { businessId: 'business-123' },
        mockRequest,
      );

      const callArgs = mockService.getNotifications.mock.calls[0][0];
      expect(callArgs.currentWeekOnly).toBe(false);
    });
  });
});
