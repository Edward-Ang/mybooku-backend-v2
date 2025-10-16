/**
 * Comprehensive Badge Count and Real-time Updates Tests
 * Tests for badge count updates and real-time functionality
 */

import React from 'react';
import { renderHook, act } from '@testing-library/react';
import { render, screen, waitFor } from '@testing-library/react';
import { 
  NotificationContextProvider, 
  useNotifications, 
  useNotificationBadges,
  useBusinessNotifications
} from '@/contexts/notification-context';
import { NotificationIcon } from '@/components/notification/notification-icon';
import { inAppNotificationService } from '@/lib/in-app-notification-service';
import { InAppNotification } from '@/types/notifications';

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

jest.mock('@/hooks/use-notification-error-handling', () => ({
  useNotificationOperationErrorHandling: () => ({
    hasError: false,
    error: null,
    executeWithErrorHandling: (fn: () => Promise<void>) => fn(),
    retry: jest.fn(),
    clearError: jest.fn(),
  }),
}));

jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

const createMockNotifications = (businessId: string, unreadCount: number = 2): InAppNotification[] => {
  return Array.from({ length: 5 }, (_, i) => ({
    id: `${businessId}-notification-${i + 1}`,
    businessId,
    userId: 'user-1',
    type: 'booking_reminder',
    title: `${businessId} Notification ${i + 1}`,
    message: `Message for ${businessId} notification ${i + 1}`,
    read: i >= unreadCount, // First 'unreadCount' notifications are unread
    timestamp: Date.now() - (i * 3600000),
    data: {
      customerName: `Customer ${i + 1}`,
      serviceName: `Service ${i + 1}`,
    },
  }));
};

describe('Badge Count and Real-time Updates', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <NotificationContextProvider>{children}</NotificationContextProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mock responses
    (inAppNotificationService.getNotifications as jest.Mock).mockImplementation((businessId: string) => {
      const notifications = createMockNotifications(businessId, 3); // 3 unread by default
      return Promise.resolve({
        notifications,
        unreadCount: notifications.filter(n => !n.read).length,
        totalCount: notifications.length,
        hasMore: false,
      });
    });
    
    (inAppNotificationService.getPreferences as jest.Mock).mockResolvedValue({
      enabled: true,
      bookingReminders: true,
      bookingCancellations: true,
      bookingCreated: true,
      bookingUpdates: true,
      emergencyAlerts: true,
      reminderTiming: 30,
      showBadgeCount: true,
      autoMarkReadOnView: false,
    });
    
    (inAppNotificationService.markAsRead as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.markAllAsRead as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.deleteNotification as jest.Mock).mockResolvedValue(undefined);
    (inAppNotificationService.subscribeToUpdates as jest.Mock).mockReturnValue(() => {});
  });

  describe('Badge Count Display', () => {
    it('should display correct badge count initially', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.unreadCount).toBe(3);
    });

    it('should update badge count when notifications are marked as read', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.unreadCount).toBe(3);

      // Mock the service to return updated count after marking as read
      (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue({
        notifications: createMockNotifications('business-1', 2), // 2 unread now
        unreadCount: 2,
        totalCount: 5,
        hasMore: false,
      });

      // Mark one notification as read
      await act(async () => {
        await result.current.markAsRead('business-1-notification-1');
      });

      // Badge count should update (optimistically)
      expect(result.current.unreadCount).toBe(2);
    });

    it('should update badge count when all notifications are marked as read', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.unreadCount).toBe(3);

      // Mark all as read
      await act(async () => {
        await result.current.markAllAsRead();
      });

      // Badge count should be 0 (optimistically)
      expect(result.current.unreadCount).toBe(0);
    });

    it('should update badge count when notifications are deleted', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.unreadCount).toBe(3);

      // Delete an unread notification
      await act(async () => {
        await result.current.deleteNotification('business-1-notification-1');
      });

      // Badge count should decrease (optimistically)
      expect(result.current.unreadCount).toBe(2);
    });

    it('should not show badge when count is zero', () => {
      // Mock zero unread notifications
      (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue({
        notifications: createMockNotifications('business-1', 0), // 0 unread
        unreadCount: 0,
        totalCount: 5,
        hasMore: false,
      });

      render(
        <NotificationContextProvider>
          <NotificationIcon businessId="business-1" onClick={jest.fn()} />
        </NotificationContextProvider>
      );

      expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    });

    it('should show 99+ for counts over 99', async () => {
      // Mock high unread count
      (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue({
        notifications: [],
        unreadCount: 150,
        totalCount: 200,
        hasMore: false,
      });

      render(
        <NotificationContextProvider>
          <NotificationIcon businessId="business-1" onClick={jest.fn()} />
        </NotificationContextProvider>
      );

      await waitFor(() => {
        const badge = screen.getByTestId('notification-badge');
        expect(badge).toHaveTextContent('99+');
      });
    });
  });

  describe('Real-time Badge Updates', () => {
    it('should update badge count in real-time when new notifications arrive', async () => {
      let updateCallback: (notification: InAppNotification) => void;
      
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation((businessId, callback) => {
        updateCallback = callback;
        return () => {};
      });

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.unreadCount).toBe(3);

      // Simulate real-time notification
      const newNotification: InAppNotification = {
        id: 'business-1-new',
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_created',
        title: 'New Real-time Notification',
        message: 'This is a real-time notification',
        read: false,
        timestamp: Date.now(),
      };

      await act(async () => {
        updateCallback!(newNotification);
      });

      // Badge count should increase
      expect(result.current.unreadCount).toBe(4);
      expect(result.current.notifications).toContainEqual(newNotification);
    });

    it('should not update badge count for read real-time notifications', async () => {
      let updateCallback: (notification: InAppNotification) => void;
      
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation((businessId, callback) => {
        updateCallback = callback;
        return () => {};
      });

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      expect(result.current.unreadCount).toBe(3);

      // Simulate real-time notification that's already read
      const readNotification: InAppNotification = {
        id: 'business-1-read',
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_created',
        title: 'Read Real-time Notification',
        message: 'This notification is already read',
        read: true,
        timestamp: Date.now(),
      };

      await act(async () => {
        updateCallback!(readNotification);
      });

      // Badge count should not increase
      expect(result.current.unreadCount).toBe(3);
      expect(result.current.notifications).toContainEqual(readNotification);
    });

    it('should show toast for new real-time notifications', async () => {
      let updateCallback: (notification: InAppNotification) => void;
      
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation((businessId, callback) => {
        updateCallback = callback;
        return () => {};
      });

      const { toast } = require('sonner');
      renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const newNotification: InAppNotification = {
        id: 'business-1-toast',
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_reminder',
        title: 'Toast Notification',
        message: 'This should show a toast',
        read: false,
        timestamp: Date.now(),
      };

      await act(async () => {
        updateCallback!(newNotification);
      });

      expect(toast.info).toHaveBeenCalledWith('Toast Notification', {
        description: 'This should show a toast',
      });
    });
  });

  describe('Multi-Business Badge Management', () => {
    it('should maintain separate badge counts for different businesses', async () => {
      // Setup different unread counts for different businesses
      (inAppNotificationService.getNotifications as jest.Mock).mockImplementation((businessId: string) => {
        const unreadCounts = {
          'business-1': 3,
          'business-2': 5,
          'business-3': 1,
        };
        const unreadCount = unreadCounts[businessId as keyof typeof unreadCounts] || 0;
        const notifications = createMockNotifications(businessId, unreadCount);
        
        return Promise.resolve({
          notifications,
          unreadCount,
          totalCount: notifications.length,
          hasMore: false,
        });
      });

      const { result } = renderHook(() => useNotificationBadges(), { wrapper });
      
      // Load data for different businesses
      const business1Hook = renderHook(() => useNotifications('business-1'), { wrapper });
      const business2Hook = renderHook(() => useNotifications('business-2'), { wrapper });
      const business3Hook = renderHook(() => useNotifications('business-3'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Each business should have its own badge count
      expect(business1Hook.result.current.unreadCount).toBe(3);
      expect(business2Hook.result.current.unreadCount).toBe(5);
      expect(business3Hook.result.current.unreadCount).toBe(1);

      // Total badge count should be sum of all businesses
      const totalCount = result.current.getTotalBadgeCount(['business-1', 'business-2', 'business-3']);
      expect(totalCount).toBe(9); // 3 + 5 + 1
    });

    it('should update only relevant business badge when notifications change', async () => {
      const business1Hook = renderHook(() => useNotifications('business-1'), { wrapper });
      const business2Hook = renderHook(() => useNotifications('business-2'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const initialBusiness1Count = business1Hook.result.current.unreadCount;
      const initialBusiness2Count = business2Hook.result.current.unreadCount;

      // Mark notification as read in business 1
      await act(async () => {
        await business1Hook.result.current.markAsRead('business-1-notification-1');
      });

      // Business 1 count should decrease
      expect(business1Hook.result.current.unreadCount).toBe(initialBusiness1Count - 1);

      // Business 2 count should remain unchanged
      expect(business2Hook.result.current.unreadCount).toBe(initialBusiness2Count);
    });
  });

  describe('Badge Count Persistence', () => {
    it('should maintain badge count when switching between businesses', async () => {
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

      const business1Count = result.current.unreadCount;

      // Switch to business 2
      rerender({ businessId: 'business-2' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const business2Count = result.current.unreadCount;

      // Switch back to business 1
      rerender({ businessId: 'business-1' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Business 1 count should be preserved
      expect(result.current.unreadCount).toBe(business1Count);

      // Counts should be different
      expect(business1Count).not.toBe(business2Count);
    });

    it('should persist badge count changes across business switches', async () => {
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

      const initialCount = result.current.unreadCount;

      // Mark a notification as read
      await act(async () => {
        await result.current.markAsRead('business-1-notification-1');
      });

      const updatedCount = result.current.unreadCount;
      expect(updatedCount).toBe(initialCount - 1);

      // Switch to business 2 and back
      rerender({ businessId: 'business-2' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      rerender({ businessId: 'business-1' });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Updated count should be preserved
      expect(result.current.unreadCount).toBe(updatedCount);
    });
  });

  describe('Badge Count Error Handling', () => {
    it('should handle badge count errors gracefully', async () => {
      // Mock API error
      (inAppNotificationService.getNotifications as jest.Mock).mockRejectedValue(new Error('API Error'));

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Should not crash and should have default state
      expect(result.current.unreadCount).toBe(0);
      expect(result.current.notifications).toEqual([]);
    });

    it('should recover badge count after error resolution', async () => {
      let shouldError = true;
      
      (inAppNotificationService.getNotifications as jest.Mock).mockImplementation(() => {
        if (shouldError) {
          return Promise.reject(new Error('Temporary Error'));
        }
        return Promise.resolve({
          notifications: createMockNotifications('business-1', 2),
          unreadCount: 2,
          totalCount: 5,
          hasMore: false,
        });
      });

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      // Should have error state
      expect(result.current.unreadCount).toBe(0);

      // Resolve error
      shouldError = false;

      // Refresh notifications
      await act(async () => {
        await result.current.refresh();
      });

      // Should recover with correct badge count
      expect(result.current.unreadCount).toBe(2);
    });
  });

  describe('Badge Count Performance', () => {
    it('should handle rapid badge count updates efficiently', async () => {
      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const startTime = performance.now();

      // Perform multiple rapid operations
      await act(async () => {
        await Promise.all([
          result.current.markAsRead('business-1-notification-1'),
          result.current.markAsRead('business-1-notification-2'),
          result.current.deleteNotification('business-1-notification-3'),
        ]);
      });

      const endTime = performance.now();

      // Should complete within reasonable time
      expect(endTime - startTime).toBeLessThan(100);

      // Badge count should be updated correctly
      expect(result.current.unreadCount).toBe(0); // All unread notifications handled
    });

    it('should debounce rapid real-time updates', async () => {
      let updateCallback: (notification: InAppNotification) => void;
      
      (inAppNotificationService.subscribeToUpdates as jest.Mock).mockImplementation((businessId, callback) => {
        updateCallback = callback;
        return () => {};
      });

      const { result } = renderHook(() => useNotifications('business-1'), { wrapper });

      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0));
      });

      const initialCount = result.current.unreadCount;

      // Send multiple rapid updates
      const notifications = Array.from({ length: 10 }, (_, i) => ({
        id: `rapid-${i}`,
        businessId: 'business-1',
        userId: 'user-1',
        type: 'booking_reminder' as const,
        title: `Rapid ${i}`,
        message: `Rapid notification ${i}`,
        read: false,
        timestamp: Date.now() + i,
      }));

      await act(async () => {
        notifications.forEach(notification => {
          updateCallback!(notification);
        });
      });

      // Should handle all updates
      expect(result.current.unreadCount).toBe(initialCount + 10);
      expect(result.current.notifications).toHaveLength(15); // 5 initial + 10 new
    });
  });

  describe('Badge Count Accessibility', () => {
    it('should provide proper ARIA attributes for badge', async () => {
      render(
        <NotificationContextProvider>
          <NotificationIcon businessId="business-1" onClick={jest.fn()} />
        </NotificationContextProvider>
      );

      await waitFor(() => {
        const badge = screen.getByTestId('notification-badge');
        expect(badge).toHaveAttribute('aria-live', 'polite');
        expect(badge).toHaveAttribute('aria-atomic', 'true');
        expect(badge).toHaveAttribute('aria-label', expect.stringContaining('unread'));
      });
    });

    it('should announce badge count changes to screen readers', async () => {
      const { rerender } = render(
        <NotificationContextProvider>
          <NotificationIcon businessId="business-1" onClick={jest.fn()} />
        </NotificationContextProvider>
      );

      await waitFor(() => {
        const badge = screen.getByTestId('notification-badge');
        expect(badge).toHaveAttribute('aria-label', '3 unread notifications');
      });

      // Mock updated count
      (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue({
        notifications: createMockNotifications('business-1', 1),
        unreadCount: 1,
        totalCount: 5,
        hasMore: false,
      });

      rerender(
        <NotificationContextProvider>
          <NotificationIcon businessId="business-1" onClick={jest.fn()} />
        </NotificationContextProvider>
      );

      await waitFor(() => {
        const badge = screen.getByTestId('notification-badge');
        expect(badge).toHaveAttribute('aria-label', '1 unread notification');
      });
    });
  });
});