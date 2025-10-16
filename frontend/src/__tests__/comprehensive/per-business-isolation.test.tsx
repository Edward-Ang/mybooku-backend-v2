/**
 * Comprehensive Per-Business Isolation Tests
 * Tests to verify per-business preference isolation and data separation
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { 
  NotificationContextProvider, 
  useNotifications, 
  useNotificationPreferences,
  useBusinessNotifications
} from '@/contexts/notification-context';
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

const createMockNotifications = (businessId: string, count: number = 3): InAppNotification[] => {
  return Array.from({ length: count }, (_, i) => ({
    id: `${businessId}-notification-${i + 1}`,
    businessId,
    userId: 'user-1',
    type: 'booking_reminder',
    title: `${businessId} Notification ${i + 1}`,
    message: `Message for ${businessId} notification ${i + 1}`,
    read: i === 0, // First notification is read
    timestamp: Date.now() - (i * 3600000), // Spread over hours
    data: {
      customerName: `Customer ${i + 1}`,
      serviceName: `Service ${i + 1}`,
    },
  }));
};

const createMockPreferences = (businessId: string): BusinessNotificationPreferences => ({
  enabled: businessId === 'business-1', // Different settings per business
  bookingReminders: true,
  bookingCancellations: businessId === 'business-2',
  bookingCreated: true,
  bookingUpdates: businessId === 'business-1',
  emergencyAlerts: true,
  reminderTiming: businessId === 'business-1' ? 30 : 60,
  showBadgeCount: true,
  autoMarkReadOnView: businessId === 'business-2',
});

describe('Per-Business Isolation', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <NotificationContextProvider>{children}</NotificationContextProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup mock responses based on business ID
    (inAppNotificationService.getNotifications as jest.Mock).mockImplementation((businessId: string) => {
      const notifications = createMockNotifications(businessId);
      return Promise.resolve({
        notifications,
        unreadCount: notifications.filter(n => !n.read).length,
        totalCount: notifications.length,
        hasMore: false,
      });
    });
    
    (inAppNotificationService.getPreferences as jest.Mock).mockImplementation((businessId: string) => {
      return Promise.resolve(createMockPreferences(businessId));
    });
    
    (inAppNotificationService.markAsRead as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.markAllAsRead as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.deleteNotification as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.updatePreferences as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.subscribeToUpdates as jest.Mock).mockReturnValue(() => {});
  });

  describe('Notification Data Isolation', () => {
    it('should maintain separate notification lists for different businesses', async () => {
      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Each business should have its own notifications
      expect(business1.current.notifications).toHaveLength(3);
      expect(business2.current.notifications).toHaveLength(3);

      // Notifications should be business-specific
      expect(business1.current.notifications.every(n => n.businessId === 'business-1')).toBe(true);
      expect(business2.current.notifications.every(n => n.businessId === 'business-2')).toBe(true);

      // Notifications should have different IDs
      const business1Ids = business1.current.notifications.map(n => n.id);
      const business2Ids = business2.current.notifications.map(n => n.id);
      expect(business1Ids).not.toEqual(business2Ids);
    });

    it('should maintain separate unread counts for different businesses', async () => {
      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Each business should have its own unread count (2 unread per business based on mock)
      expect(business1.current.unreadCount).toBe(2);
      expect(business2.current.unreadCount).toBe(2);
    });

    it('should not affect other businesses when marking notifications as read', async () => {
      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const initialBusiness2Count = business2.current.unreadCount;

      // Mark a notification as read in business 1
      await act(async () => {
        await business1.current.markAsRead('business-1-notification-2');
      });

      // Business 1 should be affected
      expect(inAppNotificationService.markAsRead).toHaveBeenCalledWith('business-1-notification-2');

      // Business 2 should not be affected
      expect(business2.current.unreadCount).toBe(initialBusiness2Count);
    });

    it('should not affect other businesses when deleting notifications', async () => {
      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const initialBusiness2Notifications = business2.current.notifications.length;

      // Delete a notification in business 1
      await act(async () => {
        await business1.current.deleteNotification('business-1-notification-1');
      });

      // Business 1 should be affected
      expect(inAppNotificationService.deleteNotification).toHaveBeenCalledWith('business-1-notification-1');

      // Business 2 should not be affected
      expect(business2.current.notifications).toHaveLength(initialBusiness2Notifications);
    });

    it('should handle mark all as read per business', async () => {
      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Mark all as read for business 1
      await act(async () => {
        await business1.current.markAllAsRead();
      });

      // Should call service with correct business ID
      expect(inAppNotificationService.markAllAsRead).toHaveBeenCalledWith('business-1');

      // Business 2 should not be affected
      expect(business2.current.unreadCount).toBe(2);
    });
  });

  describe('Preference Isolation', () => {
    it('should maintain separate preferences for different businesses', async () => {
      const { result: business1 } = renderHook(() => useNotificationPreferences('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotificationPreferences('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Each business should have different preferences
      expect(business1.current.preferences?.enabled).toBe(true);
      expect(business2.current.preferences?.enabled).toBe(false);

      expect(business1.current.preferences?.reminderTiming).toBe(30);
      expect(business2.current.preferences?.reminderTiming).toBe(60);

      expect(business1.current.preferences?.bookingUpdates).toBe(true);
      expect(business2.current.preferences?.bookingUpdates).toBe(false);
    });

    it('should not affect other businesses when updating preferences', async () => {
      const { result: business1 } = renderHook(() => useNotificationPreferences('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotificationPreferences('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const initialBusiness2Preferences = { ...business2.current.preferences };

      // Update preferences for business 1
      await act(async () => {
        await business1.current.updatePreferences({ enabled: false, reminderTiming: 120 });
      });

      // Should call service with correct business ID and preferences
      expect(inAppNotificationService.updatePreferences).toHaveBeenCalledWith(
        'business-1',
        expect.objectContaining({ enabled: false, reminderTiming: 120 })
      );

      // Business 2 preferences should remain unchanged
      expect(business2.current.preferences).toEqual(initialBusiness2Preferences);
    });

    it('should handle partial preference updates correctly', async () => {
      const { result: business1 } = renderHook(() => useNotificationPreferences('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Update only specific preferences
      await act(async () => {
        await business1.current.updatePreferences({ 
          bookingReminders: false,
          emergencyAlerts: false 
        });
      });

      // Should merge with existing preferences
      expect(inAppNotificationService.updatePreferences).toHaveBeenCalledWith(
        'business-1',
        expect.objectContaining({
          enabled: true, // Should keep existing value
          bookingReminders: false, // Should update
          emergencyAlerts: false, // Should update
          reminderTiming: 30, // Should keep existing value
        })
      );
    });
  });

  describe('Business Context Switching', () => {
    it('should switch context when using different business IDs', async () => {
      const { result, rerender } = renderHook(
        ({ businessId }) => useBusinessNotifications(businessId),
        { 
          wrapper,
          initialProps: { businessId: 'business-1' }
        }
      );

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Should load business 1 data
      expect(result.current.businessId).toBe('business-1');
      expect(result.current.notifications.every(n => n.businessId === 'business-1')).toBe(true);

      // Switch to business 2
      rerender({ businessId: 'business-2' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Should load business 2 data
      expect(result.current.businessId).toBe('business-2');
      expect(result.current.notifications.every(n => n.businessId === 'business-2')).toBe(true);
    });

    it('should maintain separate loading states for different businesses', async () => {
      // Mock loading state for business-2
      (inAppNotificationService.getNotifications as jest.Mock).mockImplementation((businessId: string) => {
        if (businessId === 'business-2') {
          return new Promise(resolve => {
            setTimeout(() => {
              resolve({
                notifications: createMockNotifications(businessId),
                unreadCount: 2,
                totalCount: 3,
                hasMore: false,
              });
            }, 100);
          });
        }
        return Promise.resolve({
          notifications: createMockNotifications(businessId),
          unreadCount: 2,
          totalCount: 3,
          hasMore: false,
        });
      });

      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      // Business 1 should load quickly
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(business1.current.isLoading).toBe(false);
      expect(business1.current.notifications).toHaveLength(3);

      // Business 2 should still be loading
      expect(business2.current.isLoading).toBe(true);
      expect(business2.current.notifications).toHaveLength(0);

      // Wait for business 2 to load
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 150));
      });

      expect(business2.current.isLoading).toBe(false);
      expect(business2.current.notifications).toHaveLength(3);
    });
  });

  describe('Real-time Updates Isolation', () => {
    it('should subscribe to updates for specific businesses only', async () => {
      const mockSubscribe = jest.fn().mockReturnValue(() => {});
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation(mockSubscribe);

      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Should subscribe to updates for each business separately
      expect(mockSubscribe).toHaveBeenCalledWith('business-1', expect.any(Function));
      expect(mockSubscribe).toHaveBeenCalledWith('business-2', expect.any(Function));
      expect(mockSubscribe).toHaveBeenCalledTimes(2);
    });

    it('should handle real-time updates for specific businesses', async () => {
      let business1Callback: (notification: InAppNotification) => void;
      let business2Callback: (notification: InAppNotification) => void;
      
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation((businessId, callback) => {
        if (businessId === 'business-1') {
          business1Callback = callback;
        } else if (businessId === 'business-2') {
          business2Callback = callback;
        }
        return () => {};
      });

      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const initialBusiness1Count = business1.current.notifications.length;
      const initialBusiness2Count = business2.current.notifications.length;

      // Simulate real-time update for business 1
      const newBusiness1Notification: InAppNotification = {
        id: 'business-1-new',
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_created',
        title: 'New Business 1 Notification',
        message: 'Real-time notification for business 1',
        read: false,
        timestamp: Date.now(),
      };

      await act(async () => {
        business1Callback!(newBusiness1Notification);
      });

      // Business 1 should receive the update
      expect(business1.current.notifications).toHaveLength(initialBusiness1Count + 1);
      expect(business1.current.notifications).toContainEqual(newBusiness1Notification);

      // Business 2 should not be affected
      expect(business2.current.notifications).toHaveLength(initialBusiness2Count);
      expect(business2.current.notifications).not.toContainEqual(newBusiness1Notification);
    });
  });

  describe('Error Isolation', () => {
    it('should isolate errors between businesses', async () => {
      // Mock error for business-2 only
      (inAppNotificationService.getNotifications as jest.Mock).mockImplementation((businessId: string) => {
        if (businessId === 'business-2') {
          return Promise.reject(new Error('Business 2 API Error'));
        }
        return Promise.resolve({
          notifications: createMockNotifications(businessId),
          unreadCount: 2,
          totalCount: 3,
          hasMore: false,
        });
      });

      const { result: business1 } = renderHook(() => useNotifications('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Business 1 should work normally
      expect(business1.current.notifications).toHaveLength(3);
      expect(business1.current.notifications.every(n => n.businessId === 'business-1')).toBe(true);

      // Business 2 should have error state but not affect business 1
      expect(business2.current.notifications).toHaveLength(0);
    });

    it('should isolate preference update errors between businesses', async () => {
      // Mock error for business-2 preference updates only
      (inAppNotificationService.updatePreferences as jest.Mock).mockImplementation((businessId: string) => {
        if (businessId === 'business-2') {
          return Promise.reject(new Error('Business 2 Preference Error'));
        }
        return Promise.resolve();
      });

      const { result: business1 } = renderHook(() => useNotificationPreferences('business-1'), { wrapper });
      const { result: business2 } = renderHook(() => useNotificationPreferences('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Try to update preferences for both businesses
      await act(async () => {
        await business1.current.updatePreferences({ enabled: false });
      });

      let business2Error = null;
      await act(async () => {
        try {
          await business2.current.updatePreferences({ enabled: false });
        } catch (error) {
          business2Error = error;
        }
      });

      // Business 1 should succeed
      expect(inAppNotificationService.updatePreferences).toHaveBeenCalledWith(
        'business-1',
        expect.objectContaining({ enabled: false })
      );

      // Business 2 should fail but not affect business 1
      expect(business2Error).toBeTruthy();
    });
  });

  describe('Memory Management', () => {
    it('should clean up subscriptions when switching businesses', async () => {
      const cleanupFunctions = new Map<string, jest.Mock>();
      
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation((businessId: string) => {
        const cleanup = jest.fn();
        cleanupFunctions.set(businessId, cleanup);
        return cleanup;
      });

      const { result, rerender } = renderHook(
        ({ businessId }) => useBusinessNotifications(businessId),
        { 
          wrapper,
          initialProps: { businessId: 'business-1' }
        }
      );

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Switch to business 2
      rerender({ businessId: 'business-2' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Business 1 cleanup should have been called
      const business1Cleanup = cleanupFunctions.get('business-1');
      expect(business1Cleanup).toHaveBeenCalled();
    });

    it('should handle multiple business contexts efficiently', async () => {
      // Create hooks for multiple businesses
      const businesses = ['business-1', 'business-2', 'business-3', 'business-4', 'business-5'];
      const hooks = businesses.map(businessId => 
        renderHook(() => useNotifications(businessId), { wrapper })
      );

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Each business should have its own data
      hooks.forEach((hook, index) => {
        const businessId = businesses[index];
        expect(hook.result.current.businessId).toBe(businessId);
        expect(hook.result.current.notifications.every(n => n.businessId === businessId)).toBe(true);
      });

      // Should have made separate API calls for each business
      expect(inAppNotificationService.getNotifications).toHaveBeenCalledTimes(5);
      businesses.forEach(businessId => {
        expect(inAppNotificationService.getNotifications).toHaveBeenCalledWith(businessId);
      });
    });
  });

  describe('Data Consistency', () => {
    it('should maintain data consistency when switching between businesses', async () => {
      const { result, rerender } = renderHook(
        ({ businessId }) => useNotifications(businessId),
        { 
          wrapper,
          initialProps: { businessId: 'business-1' }
        }
      );

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const business1Data = {
        notifications: [...result.current.notifications],
        unreadCount: result.current.unreadCount,
      };

      // Switch to business 2
      rerender({ businessId: 'business-2' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const business2Data = {
        notifications: [...result.current.notifications],
        unreadCount: result.current.unreadCount,
      };

      // Switch back to business 1
      rerender({ businessId: 'business-1' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Business 1 data should be consistent
      expect(result.current.notifications).toEqual(business1Data.notifications);
      expect(result.current.unreadCount).toBe(business1Data.unreadCount);

      // Data should be different between businesses
      expect(business1Data.notifications).not.toEqual(business2Data.notifications);
    });
  });
});