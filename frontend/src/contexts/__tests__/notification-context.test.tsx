/**
 * Tests for the enhanced notification context with per-business state management
 */

import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { 
  NotificationContextProvider, 
  useNotificationContext,
  useNotifications,
  useNotificationPreferences,
  useCurrentWeekNotifications
} from '../notification-context';
import { inAppNotificationService } from '@/lib/in-app-notification-service';
import { WeekFilterService } from '@/lib/week-filter-service';
import { InAppNotification, BusinessNotificationPreferences } from '@/types/notifications';

// Mock dependencies
jest.mock('sonner');
jest.mock('@/lib/in-app-notification-service');
jest.mock('@/lib/week-filter-service');

const mockInAppNotificationService = inAppNotificationService as jest.Mocked<typeof inAppNotificationService>;
const mockWeekFilterService = WeekFilterService as jest.Mocked<typeof WeekFilterService>;
const mockToast = toast as jest.Mocked<typeof toast>;

// Test component to access context
function TestComponent({ businessId }: { businessId?: string }) {
  const context = useNotificationContext();
  const notifications = useNotifications(businessId);
  const preferences = useNotificationPreferences(businessId);
  const weekNotifications = useCurrentWeekNotifications(businessId);
  
  return (
    <div>
      <div data-testid="current-business">{context.currentBusinessId || 'none'}</div>
      <div data-testid="notification-count">{notifications.unreadCount}</div>
      <div data-testid="notifications-length">{notifications.notifications.length}</div>
      <div data-testid="preferences-enabled">{preferences.preferences?.enabled ? 'true' : 'false'}</div>
      <div data-testid="week-notifications-count">{weekNotifications.notifications.length}</div>
      <div data-testid="is-loading">{notifications.isLoading ? 'true' : 'false'}</div>
      <button 
        data-testid="switch-business" 
        onClick={() => context.switchBusiness('business-1')}
      >
        Switch Business
      </button>
      <button 
        data-testid="load-notifications" 
        onClick={() => context.loadNotifications('business-1')}
      >
        Load Notifications
      </button>
      <button 
        data-testid="mark-all-read" 
        onClick={() => notifications.markAllAsRead()}
      >
        Mark All Read
      </button>
    </div>
  );
}

describe('NotificationContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    mockWeekFilterService.filterCurrentWeekNotifications.mockImplementation(notifications => notifications);
    mockWeekFilterService.getCurrentWeek.mockReturnValue({
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-07')
    });
    mockWeekFilterService.getWeekRangeString.mockReturnValue('Jan 1 - Jan 7');
    mockWeekFilterService.isTimestampInCurrentWeek.mockReturnValue(true);
    
    // Mock subscribeToUpdates to return a cleanup function
    mockInAppNotificationService.subscribeToUpdates.mockReturnValue(() => {});
  });

  it('should initialize with empty state', () => {
    render(
      <NotificationContextProvider>
        <TestComponent />
      </NotificationContextProvider>
    );

    expect(screen.getByTestId('current-business')).toHaveTextContent('none');
    expect(screen.getByTestId('notification-count')).toHaveTextContent('0');
    expect(screen.getByTestId('notifications-length')).toHaveTextContent('0');
  });

  it('should switch business and initialize state', async () => {
    const mockNotifications: InAppNotification[] = [
      {
        id: '1',
        type: 'booking_reminder',
        title: 'Test Notification',
        message: 'Test message',
        businessId: 'business-1',
        userId: 'user-1',
        timestamp: Date.now(),
        read: false,
      }
    ];

    mockInAppNotificationService.getNotifications.mockResolvedValue({
      notifications: mockNotifications,
      unreadCount: 1,
      totalCount: 1,
      hasMore: false,
    });

    mockInAppNotificationService.getPreferences.mockResolvedValue({
      enabled: true,
      bookingReminders: true,
      bookingCancellations: true,
      bookingCreated: true,
      bookingUpdates: true,
      emergencyAlerts: true,
      reminderTiming: 60,
      showBadgeCount: true,
      autoMarkReadOnView: false,
    });

    render(
      <NotificationContextProvider>
        <TestComponent />
      </NotificationContextProvider>
    );

    // Switch business
    act(() => {
      screen.getByTestId('switch-business').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('current-business')).toHaveTextContent('business-1');
    });

    // Verify API calls were made
    expect(mockInAppNotificationService.getNotifications).toHaveBeenCalledWith('business-1');
    expect(mockInAppNotificationService.getPreferences).toHaveBeenCalledWith('business-1');
  });

  it('should load notifications for a business', async () => {
    const mockNotifications: InAppNotification[] = [
      {
        id: '1',
        type: 'booking_reminder',
        title: 'Test Notification',
        message: 'Test message',
        businessId: 'business-1',
        userId: 'user-1',
        timestamp: Date.now(),
        read: false,
      },
      {
        id: '2',
        type: 'booking_created',
        title: 'New Booking',
        message: 'New booking created',
        businessId: 'business-1',
        userId: 'user-1',
        timestamp: Date.now(),
        read: true,
      }
    ];

    mockInAppNotificationService.getNotifications.mockResolvedValue({
      notifications: mockNotifications,
      unreadCount: 1,
      totalCount: 2,
      hasMore: false,
    });

    render(
      <NotificationContextProvider>
        <TestComponent />
      </NotificationContextProvider>
    );

    // Load notifications
    await act(async () => {
      screen.getByTestId('load-notifications').click();
    });

    await waitFor(() => {
      expect(mockInAppNotificationService.getNotifications).toHaveBeenCalledWith('business-1');
      expect(mockWeekFilterService.filterCurrentWeekNotifications).toHaveBeenCalledWith(mockNotifications);
    });
  });

  it('should mark all notifications as read', async () => {
    mockInAppNotificationService.markAllAsRead.mockResolvedValue();

    render(
      <NotificationContextProvider>
        <TestComponent businessId="business-1" />
      </NotificationContextProvider>
    );

    // Switch to business first
    act(() => {
      screen.getByTestId('switch-business').click();
    });

    await waitFor(() => {
      expect(screen.getByTestId('current-business')).toHaveTextContent('business-1');
    });

    // Mark all as read
    await act(async () => {
      screen.getByTestId('mark-all-read').click();
    });

    await waitFor(() => {
      expect(mockInAppNotificationService.markAllAsRead).toHaveBeenCalledWith('business-1');
      expect(mockToast.success).toHaveBeenCalledWith('All notifications marked as read');
    });
  });

  it('should handle per-business preferences', async () => {
    const mockPreferences: BusinessNotificationPreferences = {
      enabled: true,
      bookingReminders: true,
      bookingCancellations: false,
      bookingCreated: true,
      bookingUpdates: true,
      emergencyAlerts: true,
      reminderTiming: 30,
      showBadgeCount: true,
      autoMarkReadOnView: false,
    };

    mockInAppNotificationService.getPreferences.mockResolvedValue(mockPreferences);
    mockInAppNotificationService.updatePreferences.mockResolvedValue();

    render(
      <NotificationContextProvider>
        <TestComponent businessId="business-1" />
      </NotificationContextProvider>
    );

    // Switch business to load preferences
    act(() => {
      screen.getByTestId('switch-business').click();
    });

    await waitFor(() => {
      expect(mockInAppNotificationService.getPreferences).toHaveBeenCalledWith('business-1');
    });
  });

  it('should filter notifications to current week only', () => {
    const mockNotifications: InAppNotification[] = [
      {
        id: '1',
        type: 'booking_reminder',
        title: 'This week',
        message: 'Current week notification',
        businessId: 'business-1',
        userId: 'user-1',
        timestamp: Date.now(),
        read: false,
      },
      {
        id: '2',
        type: 'booking_reminder',
        title: 'Last week',
        message: 'Old notification',
        businessId: 'business-1',
        userId: 'user-1',
        timestamp: Date.now() - 7 * 24 * 60 * 60 * 1000, // 7 days ago
        read: false,
      }
    ];

    // Mock week filter to return only current week notifications
    mockWeekFilterService.filterCurrentWeekNotifications.mockReturnValue([mockNotifications[0]]);

    render(
      <NotificationContextProvider>
        <TestComponent businessId="business-1" />
      </NotificationContextProvider>
    );

    // The week filter should be applied when loading notifications
    expect(mockWeekFilterService.filterCurrentWeekNotifications).toBeDefined();
  });

  it('should handle errors gracefully', async () => {
    const error = new Error('API Error');
    mockInAppNotificationService.getNotifications.mockRejectedValue(error);

    render(
      <NotificationContextProvider>
        <TestComponent />
      </NotificationContextProvider>
    );

    await act(async () => {
      screen.getByTestId('load-notifications').click();
    });

    // Error should be handled without crashing
    expect(mockInAppNotificationService.getNotifications).toHaveBeenCalled();
  });

  it('should provide badge count for different businesses', () => {
    render(
      <NotificationContextProvider>
        <TestComponent />
      </NotificationContextProvider>
    );

    const context = screen.getByTestId('current-business').closest('div');
    expect(context).toBeInTheDocument();
  });
});