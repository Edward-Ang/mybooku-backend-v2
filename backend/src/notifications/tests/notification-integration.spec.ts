/**
 * Comprehensive Notification Integration Tests
 * Tests for API endpoints, database operations, and business logic
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as request from 'supertest';
import { InAppNotificationController } from '../in-app-notification.controller';
import { InAppNotificationService } from '../in-app-notification.service';
import {
  InAppNotification,
  UserNotificationPreferences,
  NotificationType,
} from '../entities';
import { WeekFilterService } from '../../common/services/week-filter.service';

describe('Notification Integration Tests', () => {
  let app: INestApplication;
  let notificationRepository: Repository<InAppNotification>;
  let preferencesRepository: Repository<UserNotificationPreferences>;
  let service: InAppNotificationService;

  const mockUser = {
    id: 'test-user-id',
    email: 'test@example.com',
    role: 'business_owner',
  };

  const mockBusiness = {
    id: 'test-business-id',
    name: 'Test Business',
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [
        TypeOrmModule.forRoot({
          type: 'sqlite',
          database: ':memory:',
          entities: [InAppNotification, UserNotificationPreferences],
          synchronize: true,
        }),
        TypeOrmModule.forFeature([
          InAppNotification,
          UserNotificationPreferences,
        ]),
      ],
      controllers: [InAppNotificationController],
      providers: [InAppNotificationService, WeekFilterService],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    notificationRepository = moduleFixture.get('InAppNotificationRepository');
    preferencesRepository = moduleFixture.get(
      'UserNotificationPreferencesRepository',
    );
    service = moduleFixture.get<InAppNotificationService>(
      InAppNotificationService,
    );
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Clear database before each test
    await notificationRepository.clear();
    await preferencesRepository.clear();
  });

  describe('API Endpoints', () => {
    describe('GET /api/notifications', () => {
      it('should return notifications for business and user', async () => {
        // Create test notifications
        const notification1 = notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'Test Notification 1',
          message: 'Test message 1',
          read: false,
        });

        const notification2 = notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_CREATED,
          title: 'Test Notification 2',
          message: 'Test message 2',
          read: true,
        });

        await notificationRepository.save([notification1, notification2]);

        const response = await request(app.getHttpServer())
          .get('/api/notifications')
          .query({ businessId: mockBusiness.id })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        expect(response.body.notifications).toHaveLength(2);
        expect(response.body.unreadCount).toBe(1);
        expect(response.body.totalCount).toBe(2);
      });

      it('should filter notifications by current week when requested', async () => {
        const thisWeekNotification = notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'This Week',
          message: 'This week notification',
          read: false,
          createdAt: new Date(),
        });

        const lastWeekNotification = notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'Last Week',
          message: 'Last week notification',
          read: false,
          createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        });

        await notificationRepository.save([
          thisWeekNotification,
          lastWeekNotification,
        ]);

        const response = await request(app.getHttpServer())
          .get('/api/notifications')
          .query({ businessId: mockBusiness.id, currentWeekOnly: 'true' })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        expect(response.body.notifications).toHaveLength(1);
        expect(response.body.notifications[0].title).toBe('This Week');
      });

      it('should return 400 when businessId is missing', async () => {
        await request(app.getHttpServer())
          .get('/api/notifications')
          .set('user', JSON.stringify(mockUser))
          .expect(400);
      });

      it('should handle pagination', async () => {
        // Create multiple notifications
        const notifications = Array.from({ length: 15 }, (_, i) =>
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: `Notification ${i + 1}`,
            message: `Message ${i + 1}`,
            read: false,
          }),
        );

        await notificationRepository.save(notifications);

        const response = await request(app.getHttpServer())
          .get('/api/notifications')
          .query({ businessId: mockBusiness.id, limit: '10', offset: '0' })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        expect(response.body.notifications).toHaveLength(10);
        expect(response.body.hasMore).toBe(true);
      });
    });

    describe('GET /api/notifications/unread-count', () => {
      it('should return unread count for business and user', async () => {
        const notifications = [
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Unread 1',
            message: 'Message 1',
            read: false,
          }),
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Unread 2',
            message: 'Message 2',
            read: false,
          }),
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Read',
            message: 'Message 3',
            read: true,
          }),
        ];

        await notificationRepository.save(notifications);

        const response = await request(app.getHttpServer())
          .get('/api/notifications/unread-count')
          .query({ businessId: mockBusiness.id })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        expect(response.body.count).toBe(2);
      });
    });

    describe('POST /api/notifications', () => {
      it('should create a new notification', async () => {
        const createRequest = {
          businessId: mockBusiness.id,
          type: NotificationType.BOOKING_CREATED,
          title: 'New Notification',
          message: 'New notification message',
          data: { customerName: 'John Doe' },
        };

        const response = await request(app.getHttpServer())
          .post('/api/notifications')
          .send(createRequest)
          .set('user', JSON.stringify(mockUser))
          .expect(201);

        expect(response.body.title).toBe(createRequest.title);
        expect(response.body.message).toBe(createRequest.message);
        expect(response.body.data).toEqual(createRequest.data);

        // Verify in database
        const saved = await notificationRepository.findOne({
          where: { id: response.body.id },
        });
        expect(saved).toBeDefined();
        expect(saved!.title).toBe(createRequest.title);
      });

      it('should return 400 for invalid request', async () => {
        const invalidRequest = {
          businessId: mockBusiness.id,
          // Missing required fields
        };

        await request(app.getHttpServer())
          .post('/api/notifications')
          .send(invalidRequest)
          .set('user', JSON.stringify(mockUser))
          .expect(400);
      });
    });

    describe('PATCH /api/notifications/:id/read', () => {
      it('should mark notification as read', async () => {
        const notification = notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'Test Notification',
          message: 'Test message',
          read: false,
        });

        const saved = await notificationRepository.save(notification);

        await request(app.getHttpServer())
          .patch(`/api/notifications/${saved.id}/read`)
          .send({ read: true })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        // Verify in database
        const updated = await notificationRepository.findOne({
          where: { id: saved.id },
        });
        expect(updated!.read).toBe(true);
        expect(updated!.readAt).toBeDefined();
      });

      it('should return 404 for non-existent notification', async () => {
        await request(app.getHttpServer())
          .patch('/api/notifications/non-existent-id/read')
          .send({ read: true })
          .set('user', JSON.stringify(mockUser))
          .expect(404);
      });
    });

    describe('POST /api/notifications/mark-all-read', () => {
      it('should mark all unread notifications as read', async () => {
        const notifications = [
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Unread 1',
            message: 'Message 1',
            read: false,
          }),
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Unread 2',
            message: 'Message 2',
            read: false,
          }),
        ];

        await notificationRepository.save(notifications);

        await request(app.getHttpServer())
          .post('/api/notifications/mark-all-read')
          .send({ businessId: mockBusiness.id })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        // Verify all are marked as read
        const updated = await notificationRepository.find({
          where: { businessId: mockBusiness.id, userId: mockUser.id },
        });

        expect(updated.every((n) => n.read)).toBe(true);
        expect(updated.every((n) => n.readAt !== null)).toBe(true);
      });
    });

    describe('DELETE /api/notifications/:id', () => {
      it('should delete notification', async () => {
        const notification = notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'Test Notification',
          message: 'Test message',
          read: false,
        });

        const saved = await notificationRepository.save(notification);

        await request(app.getHttpServer())
          .delete(`/api/notifications/${saved.id}`)
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        // Verify deleted from database
        const deleted = await notificationRepository.findOne({
          where: { id: saved.id },
        });
        expect(deleted).toBeNull();
      });

      it('should return 404 for non-existent notification', async () => {
        await request(app.getHttpServer())
          .delete('/api/notifications/non-existent-id')
          .set('user', JSON.stringify(mockUser))
          .expect(404);
      });
    });

    describe('GET /api/notifications/preferences', () => {
      it('should return user preferences', async () => {
        const preferences = preferencesRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          preferences: {
            enabled: true,
            bookingReminders: true,
            bookingCancellations: false,
            bookingUpdates: true,
            bookingCreated: true,
            emergencyAlerts: true,
            reminderTiming: 60,
            showBadgeCount: true,
            autoMarkReadOnView: false,
          },
        });

        await preferencesRepository.save(preferences);

        const response = await request(app.getHttpServer())
          .get('/api/notifications/preferences')
          .query({ businessId: mockBusiness.id })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        expect(response.body.preferences.enabled).toBe(true);
        expect(response.body.preferences.bookingReminders).toBe(true);
        expect(response.body.preferences.bookingCancellations).toBe(false);
      });

      it('should return default preferences when none exist', async () => {
        const response = await request(app.getHttpServer())
          .get('/api/notifications/preferences')
          .query({ businessId: mockBusiness.id })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        expect(response.body.preferences.enabled).toBe(true);
        expect(response.body.preferences.bookingReminders).toBe(true);
        expect(response.body.preferences.reminderTiming).toBe(60);
      });
    });

    describe('PUT /api/notifications/preferences', () => {
      it('should update user preferences', async () => {
        const newPreferences = {
          enabled: false,
          bookingReminders: false,
          bookingCancellations: true,
          bookingUpdates: false,
          bookingCreated: false,
          emergencyAlerts: true,
          reminderTiming: 120,
          showBadgeCount: false,
          autoMarkReadOnView: true,
        };

        await request(app.getHttpServer())
          .put('/api/notifications/preferences')
          .send({
            businessId: mockBusiness.id,
            preferences: newPreferences,
          })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        // Verify in database
        const saved = await preferencesRepository.findOne({
          where: { businessId: mockBusiness.id, userId: mockUser.id },
        });

        expect(saved!.preferences.enabled).toBe(false);
        expect(saved!.preferences.reminderTiming).toBe(120);
      });

      it('should create preferences if none exist', async () => {
        const newPreferences = {
          enabled: true,
          bookingReminders: true,
          bookingCancellations: true,
          bookingUpdates: true,
          bookingCreated: true,
          emergencyAlerts: true,
          reminderTiming: 30,
          showBadgeCount: true,
          autoMarkReadOnView: false,
        };

        await request(app.getHttpServer())
          .put('/api/notifications/preferences')
          .send({
            businessId: mockBusiness.id,
            preferences: newPreferences,
          })
          .set('user', JSON.stringify(mockUser))
          .expect(200);

        // Verify created in database
        const saved = await preferencesRepository.findOne({
          where: { businessId: mockBusiness.id, userId: mockUser.id },
        });

        expect(saved).toBeDefined();
        expect(saved!.preferences.reminderTiming).toBe(30);
      });
    });
  });

  describe('Business Logic', () => {
    describe('Week filtering', () => {
      it('should correctly filter notifications by current week', async () => {
        const thisWeek = new Date();
        const lastWeek = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

        const notifications = [
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'This Week',
            message: 'This week',
            read: false,
            createdAt: thisWeek,
          }),
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Last Week',
            message: 'Last week',
            read: false,
            createdAt: lastWeek,
          }),
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Next Week',
            message: 'Next week',
            read: false,
            createdAt: nextWeek,
          }),
        ];

        await notificationRepository.save(notifications);

        const result = await service.getNotifications({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          currentWeekOnly: true,
        });

        expect(result.notifications).toHaveLength(1);
        expect(result.notifications[0].title).toBe('This Week');
      });
    });

    describe('Per-business isolation', () => {
      it('should isolate notifications by business', async () => {
        const business1Notification = notificationRepository.create({
          businessId: 'business-1',
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'Business 1',
          message: 'Business 1 notification',
          read: false,
        });

        const business2Notification = notificationRepository.create({
          businessId: 'business-2',
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: 'Business 2',
          message: 'Business 2 notification',
          read: false,
        });

        await notificationRepository.save([
          business1Notification,
          business2Notification,
        ]);

        const business1Result = await service.getNotifications({
          businessId: 'business-1',
          userId: mockUser.id,
          currentWeekOnly: false,
        });

        const business2Result = await service.getNotifications({
          businessId: 'business-2',
          userId: mockUser.id,
          currentWeekOnly: false,
        });

        expect(business1Result.notifications).toHaveLength(1);
        expect(business1Result.notifications[0].title).toBe('Business 1');

        expect(business2Result.notifications).toHaveLength(1);
        expect(business2Result.notifications[0].title).toBe('Business 2');
      });

      it('should isolate preferences by business', async () => {
        const business1Preferences = preferencesRepository.create({
          businessId: 'business-1',
          userId: mockUser.id,
          preferences: {
            enabled: true,
            bookingReminders: true,
            bookingCancellations: false,
            bookingUpdates: true,
            bookingCreated: true,
            emergencyAlerts: true,
            reminderTiming: 30,
            showBadgeCount: true,
            autoMarkReadOnView: false,
          },
        });

        const business2Preferences = preferencesRepository.create({
          businessId: 'business-2',
          userId: mockUser.id,
          preferences: {
            enabled: false,
            bookingReminders: false,
            bookingCancellations: true,
            bookingUpdates: false,
            bookingCreated: false,
            emergencyAlerts: true,
            reminderTiming: 60,
            showBadgeCount: false,
            autoMarkReadOnView: true,
          },
        });

        await preferencesRepository.save([
          business1Preferences,
          business2Preferences,
        ]);

        const business1Result = await service.getUserPreferences(
          'business-1',
          mockUser.id,
        );
        const business2Result = await service.getUserPreferences(
          'business-2',
          mockUser.id,
        );

        expect(business1Result.enabled).toBe(true);
        expect(business1Result.reminderTiming).toBe(30);

        expect(business2Result.enabled).toBe(false);
        expect(business2Result.reminderTiming).toBe(60);
      });
    });

    describe('Badge count updates', () => {
      it('should update badge count when notifications are marked as read', async () => {
        const notifications = [
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Unread 1',
            message: 'Message 1',
            read: false,
          }),
          notificationRepository.create({
            businessId: mockBusiness.id,
            userId: mockUser.id,
            type: NotificationType.BOOKING_REMINDER,
            title: 'Unread 2',
            message: 'Message 2',
            read: false,
          }),
        ];

        const saved = await notificationRepository.save(notifications);

        // Initial count should be 2
        let count = await service.getUnreadCount(mockBusiness.id, mockUser.id);
        expect(count).toBe(2);

        // Mark one as read
        await service.markAsRead(saved[0].id, mockUser.id);

        // Count should be 1
        count = await service.getUnreadCount(mockBusiness.id, mockUser.id);
        expect(count).toBe(1);

        // Mark all as read
        await service.markAllAsRead(mockBusiness.id, mockUser.id);

        // Count should be 0
        count = await service.getUnreadCount(mockBusiness.id, mockUser.id);
        expect(count).toBe(0);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid notification IDs gracefully', async () => {
      await expect(
        service.markAsRead('invalid-id', mockUser.id),
      ).rejects.toThrow();
      await expect(
        service.deleteNotification('invalid-id', mockUser.id),
      ).rejects.toThrow();
    });

    it('should handle missing business ID', async () => {
      await expect(
        service.getNotifications({
          businessId: '',
          userId: mockUser.id,
          currentWeekOnly: false,
        }),
      ).rejects.toThrow();
    });

    it('should handle database connection errors', async () => {
      // This would require mocking the database connection
      // In a real test, you might temporarily disconnect the database
      // For now, we'll test that the service handles repository errors
      jest
        .spyOn(notificationRepository, 'findAndCount')
        .mockRejectedValue(new Error('Database error'));

      await expect(
        service.getNotifications({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          currentWeekOnly: false,
        }),
      ).rejects.toThrow('Database error');

      // Restore the mock
      jest.restoreAllMocks();
    });
  });

  describe('Performance', () => {
    it('should handle large numbers of notifications efficiently', async () => {
      // Create 1000 notifications
      const notifications = Array.from({ length: 1000 }, (_, i) =>
        notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: `Notification ${i + 1}`,
          message: `Message ${i + 1}`,
          read: i % 3 === 0, // Every third notification is read
        }),
      );

      const startTime = Date.now();
      await notificationRepository.save(notifications);
      const saveTime = Date.now() - startTime;

      // Should save within reasonable time (less than 5 seconds)
      expect(saveTime).toBeLessThan(5000);

      // Test querying with pagination
      const queryStartTime = Date.now();
      const result = await service.getNotifications({
        businessId: mockBusiness.id,
        userId: mockUser.id,
        currentWeekOnly: false,
        limit: 50,
        offset: 0,
      });
      const queryTime = Date.now() - queryStartTime;

      // Should query within reasonable time (less than 1 second)
      expect(queryTime).toBeLessThan(1000);
      expect(result.notifications).toHaveLength(50);
      expect(result.totalCount).toBe(1000);
      expect(result.hasMore).toBe(true);
    });

    it('should efficiently count unread notifications', async () => {
      // Create many notifications
      const notifications = Array.from({ length: 500 }, (_, i) =>
        notificationRepository.create({
          businessId: mockBusiness.id,
          userId: mockUser.id,
          type: NotificationType.BOOKING_REMINDER,
          title: `Notification ${i + 1}`,
          message: `Message ${i + 1}`,
          read: i % 4 === 0, // Every fourth notification is read
        }),
      );

      await notificationRepository.save(notifications);

      const startTime = Date.now();
      const count = await service.getUnreadCount(mockBusiness.id, mockUser.id);
      const queryTime = Date.now() - startTime;

      // Should count within reasonable time (less than 500ms)
      expect(queryTime).toBeLessThan(500);
      expect(count).toBe(375); // 500 - 125 read notifications
    });
  });
});
