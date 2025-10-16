import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { NotificationCleanupService } from '../notification-cleanup.service';
import { InAppNotification } from '../../entities';
import { WeekFilterService } from '../../../common/services/week-filter.service';

describe('NotificationCleanupService', () => {
  let service: NotificationCleanupService;
  let notificationRepository: jest.Mocked<Repository<InAppNotification>>;
  let weekFilterService: jest.Mocked<WeekFilterService>;

  const mockWeekRange = {
    startDate: new Date('2024-01-01T00:00:00'),
    endDate: new Date('2024-01-07T23:59:59'),
  };

  beforeEach(async () => {
    const mockRepository = {
      delete: jest.fn(),
      count: jest.fn(),
    };

    const mockWeekFilterService = {
      getCurrentWeek: jest.fn().mockReturnValue(mockWeekRange),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationCleanupService,
        {
          provide: getRepositoryToken(InAppNotification),
          useValue: mockRepository,
        },
        {
          provide: WeekFilterService,
          useValue: mockWeekFilterService,
        },
      ],
    }).compile();

    service = module.get<NotificationCleanupService>(
      NotificationCleanupService,
    );
    notificationRepository = module.get(getRepositoryToken(InAppNotification));
    weekFilterService = module.get(WeekFilterService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('cleanupOldNotifications', () => {
    it('should delete notifications older than current week', async () => {
      const mockDeleteResult = { affected: 5, raw: {} };
      notificationRepository.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.cleanupOldNotifications();

      expect(weekFilterService.getCurrentWeek).toHaveBeenCalled();
      expect(notificationRepository.delete).toHaveBeenCalledWith({
        createdAt: LessThan(mockWeekRange.startDate),
      });
      expect(result.deletedCount).toBe(5);
      expect(result.weekStartDate).toEqual(mockWeekRange.startDate);
      expect(result.cleanupDate).toBeInstanceOf(Date);
    });

    it('should handle zero deletions', async () => {
      const mockDeleteResult = { affected: 0, raw: {} };
      notificationRepository.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.cleanupOldNotifications();

      expect(result.deletedCount).toBe(0);
    });

    it('should handle undefined affected count', async () => {
      const mockDeleteResult = { affected: undefined, raw: {} };
      notificationRepository.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.cleanupOldNotifications();

      expect(result.deletedCount).toBe(0);
    });
  });

  describe('cleanupNotificationsOlderThan', () => {
    it('should delete notifications older than specified date', async () => {
      const cutoffDate = new Date('2024-01-15T00:00:00');
      const mockDeleteResult = { affected: 3, raw: {} };
      notificationRepository.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.cleanupNotificationsOlderThan(cutoffDate);

      expect(notificationRepository.delete).toHaveBeenCalledWith({
        createdAt: LessThan(cutoffDate),
      });
      expect(result.deletedCount).toBe(3);
      expect(result.weekStartDate).toEqual(cutoffDate);
    });
  });

  describe('cleanupBusinessNotifications', () => {
    it('should delete old notifications for specific business', async () => {
      const businessId = 'business-123';
      const mockDeleteResult = { affected: 2, raw: {} };
      notificationRepository.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.cleanupBusinessNotifications(businessId);

      expect(notificationRepository.delete).toHaveBeenCalledWith({
        businessId,
        createdAt: LessThan(mockWeekRange.startDate),
      });
      expect(result.deletedCount).toBe(2);
    });
  });

  describe('getCleanupPreview', () => {
    it('should return count of notifications that would be deleted', async () => {
      const mockCount = 10;
      notificationRepository.count.mockResolvedValue(mockCount);

      const result = await service.getCleanupPreview();

      expect(notificationRepository.count).toHaveBeenCalledWith({
        where: {
          createdAt: LessThan(mockWeekRange.startDate),
        },
      });
      expect(result.count).toBe(10);
      expect(result.weekStartDate).toEqual(mockWeekRange.startDate);
    });
  });

  describe('getCleanupStats', () => {
    it('should return comprehensive cleanup statistics', async () => {
      const totalNotifications = 50;
      const oldNotifications = 15;
      notificationRepository.count
        .mockResolvedValueOnce(totalNotifications)
        .mockResolvedValueOnce(oldNotifications);

      const result = await service.getCleanupStats();

      expect(notificationRepository.count).toHaveBeenCalledTimes(2);
      expect(result.totalNotifications).toBe(50);
      expect(result.oldNotifications).toBe(15);
      expect(result.currentWeekNotifications).toBe(35);
      expect(result.weekStartDate).toEqual(mockWeekRange.startDate);
    });
  });

  describe('forceCleanupAll', () => {
    it('should delete all notifications', async () => {
      const mockDeleteResult = { affected: 100, raw: {} };
      notificationRepository.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.forceCleanupAll();

      expect(notificationRepository.delete).toHaveBeenCalledWith({});
      expect(result.deletedCount).toBe(100);
    });
  });

  describe('automaticCleanup', () => {
    it('should perform cleanup and log results', async () => {
      const mockDeleteResult = { affected: 8, raw: {} };
      notificationRepository.delete.mockResolvedValue(mockDeleteResult);

      const result = await service.automaticCleanup();

      expect(result.deletedCount).toBe(8);
      expect(result.weekStartDate).toEqual(mockWeekRange.startDate);
    });

    it('should handle cleanup errors', async () => {
      const error = new Error('Database error');
      notificationRepository.delete.mockRejectedValue(error);

      await expect(service.automaticCleanup()).rejects.toThrow(
        'Database error',
      );
    });
  });
});
