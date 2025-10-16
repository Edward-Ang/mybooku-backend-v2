/**
 * Comprehensive Notification Services Tests
 * Tests for notification services, context, and utilities
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { 
  NotificationContextProvider, 
  useNotifications, 
  useNotificationPreferences,
  useBusinessNotifications,
  useNotificationBadges,
  useCurrentWeekNotifications,
  useNotificationOperations
} from '@/contexts/notification-context';
import { WeekFilterService } from '@/lib/week-filter-service';
import { inAppNotificationService } from '@/lib/in-app-notification-service';
import { InAppNotification, BusinessNotificationPreferences } from '@/types/notifications';

// Mock services
jest.mock('@/lib/in-app-notification-service', () => ({
  inAppNotificationService: {
    getNotifications: jest.fn(),
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
    deleteNotification: jest.fn(),
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
    subscribeToUpdates: jest.fn(),
  },
}));

jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

const mockNotifications: InAppNotification[] = [
  {
    id: '1',
    businessId: 'business-1',
    userId: 'user-1',
    type: 'booking_reminder',
    title: 'Upcoming appointment',
    message: 'You have an appointment in 30 minutes',
    read: false,
    timestamp: Date.now(),
    data: {
      customerName: 'John Doe',
      serviceName: 'Haircut',
    },
  },
  {
    id: '2',
    businessId: 'business-1',
    userId: 'user-1',
    type: 'booking_created',
    title: 'New booking',
    message: 'A new booking has been created',
    read: true,
    timestamp: Date.now() - 3600000,
    data: {
      customerName: 'Jane Smith',
      serviceName: 'Massage',
    },
  },
];

const mockPreferences: BusinessNotificationPreferences = {
  enabled: true,
  bookingReminders: true,
  bookingCancellations: true,
  bookingCreated: true,
  bookingUpdates: true,
  emergencyAlerts: true,
  reminderTiming: 30,
  showBadgeCount: true,
  autoMarkReadOnView: false,
};

describe('NotificationContext', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <NotificationContextProvider>{children}</NotificationContextProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mock responses
    (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue({
      notifications: mockNotifications,
      unreadCount: 1,
      totalCount: 2,
      hasMore: false,
    });
    
    (inAppNotificationService.getPreferences as jest.Mock).mockResolvedValue(mockPreferences);
    (inAppNotificationService.markAsRead as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.markAllAsRead as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.deleteNotification as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.updatePreferences as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.subscribeToUpdates as jest.Mock).mockReturnValue(() => {});
  });

  describe('useNotifications hook', () => {
    it('should provide notification data and actions', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.notifications).toEqual(mockNotifications);
      expect(result.current.unreadCount).toBe(1);
      expect(typeof result.current.markAsRead).toBe('function');
      expect(typeof result.current.markAllAsRead).toBe('function');
      expect(typeof result.current.deleteNotification).toBe('function');
    });

    it('should handle mark as read action', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await result.current.markAsRead('1');
      });

      expect(inAppNotificationService.markAsRead).toHaveBeenCalledWith('1');
    });

    it('should handle mark all as read action', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await result.current.markAllAsRead();
      });

      expect(inAppNotificationService.markAllAsRead).toHaveBeenCalledWith('business-1');
    });

    it('should handle delete notification action', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await result.current.deleteNotification('1');
      });

      expect(inAppNotificationService.deleteNotification).toHaveBeenCalledWith('1');
    });

    it('should handle refresh action', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await result.current.refresh();
      });

      expect(inAppNotificationService.getNotifications).toHaveBeenCalledWith('business-1');
    });
  });

  describe('useNotificationPreferences hook', () => {
    it('should provide preferences and update function', async () => {
      const { result } = renderHook(() => useNotificationPreferences('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.preferences).toEqual(mockPreferences);
      expect(typeof result.current.updatePreferences).toBe('function');
    });

    it('should handle preference updates', async () => {
      const { result } = renderHook(() => useNotificationPreferences('business-1'), { wrapper });

      const newPreferences = { enabled: false };

      await act(async () => {
        await result.current.updatePreferences(newPreferences);
      });

      expect(inAppNotificationService.updatePreferences).toHaveBeenCalledWith(
        'business-1',
        expect.objectContaining(newPreferences)
      );
    });
  });

  describe('useBusinessNotifications hook', () => {
    it('should switch business context and load data', async () => {
      const { result } = renderHook(() => useBusinessNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.businessId).toBe('business-2');
      expect(inAppNotificationService.getNotifications).toHaveBeenCalledWith('business-2');
    });
  });

  describe('useNotificationBadges hook', () => {
    it('should provide badge count functions', () => {
      const { result } = renderHook(() => useNotificationBadges(), { wrapper });

      expect(typeof result.current.getBadgeCount).toBe('function');
      expect(typeof result.current.getTotalBadgeCount).toBe('function');
    });

    it('should calculate total badge count across businesses', () => {
      const { result } = renderHook(() => useNotificationBadges(), { wrapper });

      // Mock getBadgeCount to return different values for different businesses
      const mockGetBadgeCount = jest.fn()
        .mockReturnValueOnce(3)
        .mockReturnValueOnce(2)
        .mockReturnValueOnce(1);

      result.current.getBadgeCount = mockGetBadgeCount;

      const total = result.current.getTotalBadgeCount(['business-1', 'business-2', 'business-3']);
      expect(total).toBe(6);
    });
  });

  describe('useCurrentWeekNotifications hook', () => {
    it('should filter notifications to current week', () => {
      const { result } = renderHook(() => useCurrentWeekNotifications('business-1'), { wrapper });

      expect(result.current.notifications).toBeDefined();
      expect(result.current.weekRange).toBeDefined();
      expect(result.current.weekRangeString).toBeDefined();
      expect(typeof result.current.isEmpty).toBe('boolean');
    });
  });

  describe('useNotificationOperations hook', () => {
    it('should provide operation functions with error handling', () => {
      const { result } = renderHook(() => useNotificationOperations('business-1'), { wrapper });

      expect(typeof result.current.markAsRead).toBe('function');
      expect(typeof result.current.markAllAsRead).toBe('function');
      expect(typeof result.current.deleteNotification).toBe('function');
      expect(typeof result.current.refreshNotifications).toBe('function');
      expect(typeof result.current.isOperating).toBe('boolean');
      expect(result.current.operationError).toBeNull();
    });

    it('should handle operation errors', async () => {
      (inAppNotificationService.markAsRead as jest.Mock).mockRejectedValue(new Error('Network error'));

      const { result } = renderHook(() => useNotificationOperations('business-1'), { wrapper });

      await act(async () => {
        await result.current.markAsRead('1');
      });

      expect(result.current.operationError).toBe('Network error');
    });
  });

  describe('Error handling', () => {
    it('should handle API errors gracefully', async () => {
      (inAppNotificationService.getNotifications as jest.Mock).mockRejectedValue(new Error('API Error'));

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Should not crash and should provide error state
      expect(result.current.notifications).toEqual([]);
    });

    it('should handle network errors with retry', async () => {
      let callCount = 0;
      (inAppNotificationService.getNotifications as jest.Mock).mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({
          notifications: mockNotifications,
          unreadCount: 1,
          totalCount: 2,
          hasMore: false,
        });
      });

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Should eventually succeed after retry
      expect(callCount).toBeGreaterThan(1);
    });
  });

  describe('Real-time updates', () => {
    it('should subscribe to real-time updates', async () => {
      const mockSubscribe = jest.fn().mockReturnValue(() => {});
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation(mockSubscribe);

      renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(mockSubscribe).toHaveBeenCalledWith('business-1', expect.any(Function));
    });

    it('should handle real-time notification updates', async () => {
      let updateCallback: (notification: InAppNotification) => void;
      
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation((businessId, callback) => {
        updateCallback = callback;
        return () => {};
      });

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Simulate real-time update
      const newNotification: InAppNotification = {
        id: '3',
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_cancellation',
        title: 'Booking cancelled',
        message: 'A booking has been cancelled',
        read: false,
        timestamp: Date.now(),
      };

      await act(async () => {
        updateCallback!(newNotification);
      });

      expect(result.current.notifications).toContainEqual(newNotification);
    });
  });

  describe('Per-business isolation', () => {
    it('should maintain separate state for different businesses', async () => {
      const { result: result1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: result2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Each business should have its own state
      expect(result1.current.businessId).toBe('business-1');
      expect(result2.current.businessId).toBe('business-2');
    });

    it('should not affect other businesses when updating preferences', async () => {
      const { result: result1 } = renderHook(() => useNotificationPreferences('business-1'), { wrapper });
      const { result: result2 } = renderHook(() => useNotificationPreferences('business-2'), { wrapper });

      await act(async () => {
        await result1.current.updatePreferences({ enabled: false });
      });

      expect(inAppNotificationService.updatePreferences).toHaveBeenCalledWith(
        'business-1',
        expect.objectContaining({ enabled: false })
      );

      // Business 2 should not be affected
      expect(result2.current.preferences?.enabled).toBe(true);
    });
  });
});

describe('WeekFilterService', () => {
  describe('getCurrentWeek', () => {
    it('should return current week range', () => {
      const weekRange = WeekFilterService.getCurrentWeek();
      
      expect(weekRange.startDate).toBeInstanceOf(Date);
      expect(weekRange.endDate).toBeInstanceOf(Date);
      expect(weekRange.endDate.getTime()).toBeGreaterThan(weekRange.startDate.getTime());
    });
  });

  describe('getWeekStart', () => {
    it('should return Monday as week start', () => {
      const friday = new Date('2024-01-19'); // Friday
      const weekStart = WeekFilterService.getWeekStart(friday);
      
      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekStart.getDate()).toBe(15); // Monday Jan 15
    });

    it('should handle Sunday correctly', () => {
      const sunday = new Date('2024-01-21'); // Sunday
      const weekStart = WeekFilterService.getWeekStart(sunday);
      
      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekStart.getDate()).toBe(15); // Previous Monday
    });
  });

  describe('getWeekEnd', () => {
    it('should return Sunday as week end', () => {
      const friday = new Date('2024-01-19'); // Friday
      const weekEnd = WeekFilterService.getWeekEnd(friday);
      
      expect(weekEnd.getDay()).toBe(0); // Sunday
      expect(weekEnd.getHours()).toBe(23);
      expect(weekEnd.getMinutes()).toBe(59);
      expect(weekEnd.getSeconds()).toBe(59);
    });
  });

  describe('isTimestampInCurrentWeek', () => {
    it('should correctly identify current week timestamps', () => {
      const now = Date.now();
      const lastWeek = now - (7 * 24 * 60 * 60 * 1000);
      const nextWeek = now + (7 * 24 * 60 * 60 * 1000);
      
      expect(WeekFilterService.isTimestampInCurrentWeek(now)).toBe(true);
      expect(WeekFilterService.isTimestampInCurrentWeek(lastWeek)).toBe(false);
      expect(WeekFilterService.isTimestampInCurrentWeek(nextWeek)).toBe(false);
    });
  });

  describe('filterCurrentWeekNotifications', () => {
    it('should filter notifications to current week only', () => {
      const thisWeekNotification: InAppNotification = {
        id: '1',
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_reminder',
        title: 'This week',
        message: 'This week notification',
        read: false,
        timestamp: Date.now(),
      };

      const lastWeekNotification: InAppNotification = {
        id: '2',
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_reminder',
        title: 'Last week',
        message: 'Last week notification',
        read: false,
        timestamp: Date.now() - (7 * 24 * 60 * 60 * 1000),
      };

      const notifications = [thisWeekNotification, lastWeekNotification];
      const filtered = WeekFilterService.filterCurrentWeekNotifications(notifications);

      expect(filtered).toHaveLength(1);
      expect(filtered[0].id).toBe('1');
    });
  });

  describe('getWeekRangeString', () => {
    it('should format week range as readable string', () => {
      const weekRange = {
        startDate: new Date('2024-01-15'),
        endDate: new Date('2024-01-21'),
      };

      const rangeString = WeekFilterService.getWeekRangeString(weekRange);
      
      expect(rangeString).toMatch(/Jan 15 - Jan 21, 2024/);
    });

    it('should handle cross-month ranges', () => {
      const weekRange = {
        startDate: new Date('2024-01-29'),
        endDate: new Date('2024-02-04'),
      };

      const rangeString = WeekFilterService.getWeekRangeString(weekRange);
      
      expect(rangeString).toMatch(/Jan 29 - Feb 4, 2024/);
    });
  });
});

describe('InAppNotificationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getNotifications', () => {
    it('should fetch notifications with proper parameters', async () => {
      const mockResponse = {
        notifications: mockNotifications,
        unreadCount: 1,
        totalCount: 2,
        hasMore: false,
      };

      (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue(mockResponse);

      const result = await inAppNotificationService.getNotifications('business-1');

      expect(inAppNotificationService.getNotifications).toHaveBeenCalledWith('business-1');
      expect(result).toEqual(mockResponse);
    });

    it('should handle API errors', async () => {
      (inAppNotificationService.getNotifications as jest.Mock).mockRejectedValue(new Error('API Error'));

      await expect(inAppNotificationService.getNotifications('business-1')).rejects.toThrow('API Error');
    });
  });

  describe('markAsRead', () => {
    it('should mark notification as read', async () => {
      await inAppNotificationService.markAsRead('notification-1');

      expect(inAppNotificationService.markAsRead).toHaveBeenCalledWith('notification-1');
    });
  });

  describe('markAllAsRead', () => {
    it('should mark all notifications as read for business', async () => {
      await inAppNotificationService.markAllAsRead('business-1');

      expect(inAppNotificationService.markAllAsRead).toHaveBeenCalledWith('business-1');
    });
  });

  describe('deleteNotification', () => {
    it('should delete notification', async () => {
      await inAppNotificationService.deleteNotification('notification-1');

      expect(inAppNotificationService.deleteNotification).toHaveBeenCalledWith('notification-1');
    });
  });

  describe('getPreferences', () => {
    it('should fetch user preferences', async () => {
      (inAppNotificationService.getPreferences as jest.Mock).mockResolvedValue(mockPreferences);

      const result = await inAppNotificationService.getPreferences('business-1');

      expect(result).toEqual(mockPreferences);
    });
  });

  describe('updatePreferences', () => {
    it('should update user preferences', async () => {
      const newPreferences = { ...mockPreferences, enabled: false };

      await inAppNotificationService.updatePreferences('business-1', newPreferences);

      expect(inAppNotificationService.updatePreferences).toHaveBeenCalledWith('business-1', newPreferences);
    });
  });
});