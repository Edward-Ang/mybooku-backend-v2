/**
 * Comprehensive Notification Components Tests
 * Tests for all notification UI components with full coverage
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NotificationDialog } from '@/components/notification/notification-dialog';
import { NotificationIcon, NotificationBadge } from '@/components/notification/notification-icon';
import { NotificationsTab } from '@/components/settings/notifications-tab';
import { InAppNotification, BusinessNotificationPreferences } from '@/types/notifications';

// Mock dependencies
jest.mock('@/contexts/notification-context', () => ({
  useNotifications: jest.fn(),
  useNotificationPreferences: jest.fn(),
}));

jest.mock('@/hooks/use-notification-error-handling', () => ({
  useNotificationOperationErrorHandling: jest.fn(),
  useNotificationPreferencesErrorHandling: jest.fn(),
}));

jest.mock('@/lib/week-filter-service', () => ({
  WeekFilterService: {
    isTimestampInCurrentWeek: jest.fn(() => true),
    getCurrentWeek: jest.fn(() => ({ startDate: new Date(), endDate: new Date() })),
    getWeekRangeString: jest.fn(() => 'Dec 16 - Dec 22, 2024'),
    filterCurrentWeekNotifications: jest.fn((notifications) => notifications),
  },
}));

jest.mock('@/lib/in-app-notification-service', () => ({
  inAppNotificationService: {
    getPreferences: jest.fn(),
    updatePreferences: jest.fn(),
  },
}));

jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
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

describe('NotificationDialog Component', () => {
  const mockUseNotifications = {
    notifications: mockNotifications,
    unreadCount: 1,
    isLoading: false,
    markAsRead: jest.fn(),
    markAllAsRead: jest.fn(),
    deleteNotification: jest.fn(),
  };

  const mockErrorHandling = {
    hasError: false,
    error: null,
    executeWithErrorHandling: jest.fn((fn) => fn()),
    retry: jest.fn(),
    clearError: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    require('@/contexts/notification-context').useNotifications.mockReturnValue(mockUseNotifications);
    require('@/hooks/use-notification-error-handling').useNotificationOperationErrorHandling.mockReturnValue(mockErrorHandling);
  });

  it('should render dialog with notifications', () => {
    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={jest.fn()} 
        businessId="business-1" 
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Upcoming appointment')).toBeInTheDocument();
    expect(screen.getByText('New booking')).toBeInTheDocument();
  });

  it('should show empty state when no notifications', () => {
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      ...mockUseNotifications,
      notifications: [],
      unreadCount: 0,
    });

    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={jest.fn()} 
        businessId="business-1" 
      />
    );

    expect(screen.getByText('No notifications this week')).toBeInTheDocument();
  });

  it('should handle mark as read action', async () => {
    const user = userEvent.setup();
    const markAsRead = jest.fn();
    
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      ...mockUseNotifications,
      markAsRead,
    });

    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={jest.fn()} 
        businessId="business-1" 
      />
    );

    const markReadButton = screen.getByLabelText(/Mark "Upcoming appointment" as read/);
    await user.click(markReadButton);

    expect(markAsRead).toHaveBeenCalledWith('1');
  });

  it('should handle delete notification action', async () => {
    const user = userEvent.setup();
    const deleteNotification = jest.fn();
    
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      ...mockUseNotifications,
      deleteNotification,
    });

    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={jest.fn()} 
        businessId="business-1" 
      />
    );

    const deleteButton = screen.getByLabelText(/Delete "Upcoming appointment" notification/);
    await user.click(deleteButton);

    expect(deleteNotification).toHaveBeenCalledWith('1');
  });

  it('should handle mark all as read action', async () => {
    const user = userEvent.setup();
    const markAllAsRead = jest.fn();
    
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      ...mockUseNotifications,
      markAllAsRead,
    });

    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={jest.fn()} 
        businessId="business-1" 
      />
    );

    const markAllReadButton = screen.getByText('Mark all read');
    await user.click(markAllReadButton);

    expect(markAllAsRead).toHaveBeenCalled();
  });

  it('should show loading state', () => {
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      ...mockUseNotifications,
      isLoading: true,
    });

    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={jest.fn()} 
        businessId="business-1" 
      />
    );

    expect(screen.getByTestId('notification-dialog-loading')).toBeInTheDocument();
  });

  it('should handle keyboard navigation', async () => {
    const user = userEvent.setup();
    const onClose = jest.fn();

    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={onClose} 
        businessId="business-1" 
      />
    );

    // Test Escape key
    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });

  it('should handle error states', () => {
    require('@/hooks/use-notification-error-handling').useNotificationOperationErrorHandling.mockReturnValue({
      ...mockErrorHandling,
      hasError: true,
      error: { message: 'Failed to load notifications' },
    });

    render(
      <NotificationDialog 
        isOpen={true} 
        onClose={jest.fn()} 
        businessId="business-1" 
      />
    );

    expect(screen.getByText('Failed to load notifications')).toBeInTheDocument();
  });
});

describe('NotificationIcon Component', () => {
  const mockUseNotifications = {
    unreadCount: 3,
    isLoading: false,
  };

  const mockErrorHandling = {
    hasError: false,
    error: null,
    retry: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    require('@/contexts/notification-context').useNotifications.mockReturnValue(mockUseNotifications);
    require('@/hooks/use-notification-error-handling').useNotificationOperationErrorHandling.mockReturnValue(mockErrorHandling);
  });

  it('should render notification icon with badge', () => {
    render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

    expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
    expect(screen.getByTestId('notification-badge')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('should not show badge when count is zero', () => {
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      ...mockUseNotifications,
      unreadCount: 0,
    });

    render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

    expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
  });

  it('should handle click events', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();

    render(<NotificationIcon businessId="business-1" onClick={onClick} />);

    const button = screen.getByTestId('notification-icon');
    await user.click(button);

    expect(onClick).toHaveBeenCalled();
  });

  it('should handle keyboard events', async () => {
    const user = userEvent.setup();
    const onClick = jest.fn();

    render(<NotificationIcon businessId="business-1" onClick={onClick} />);

    const button = screen.getByTestId('notification-icon');
    
    // Test Enter key
    await user.type(button, '{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
    
    // Test Space key
    await user.type(button, ' ');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('should show loading state', () => {
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      ...mockUseNotifications,
      isLoading: true,
      unreadCount: 0,
    });

    render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

    expect(screen.getByTestId('notification-icon-loading')).toBeInTheDocument();
  });

  it('should show error state', () => {
    require('@/hooks/use-notification-error-handling').useNotificationOperationErrorHandling.mockReturnValue({
      ...mockErrorHandling,
      hasError: true,
      error: { message: 'Network error' },
    });

    render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

    expect(screen.getByLabelText('Notification error - click to retry')).toBeInTheDocument();
  });

  it('should have proper accessibility attributes', () => {
    render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

    const button = screen.getByTestId('notification-icon');
    expect(button).toHaveAttribute('aria-label', expect.stringContaining('3 unread'));
    expect(button).toHaveAttribute('aria-describedby', 'notification-icon-help');
  });
});

describe('NotificationBadge Component', () => {
  it('should render badge with count', () => {
    render(<NotificationBadge count={5} />);

    const badge = screen.getByTestId('notification-badge');
    expect(badge).toBeInTheDocument();
    expect(badge).toHaveTextContent('5');
  });

  it('should not render when count is zero', () => {
    render(<NotificationBadge count={0} />);

    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
  });

  it('should show 99+ for counts over 99', () => {
    render(<NotificationBadge count={150} />);

    const badge = screen.getByTestId('notification-badge');
    expect(badge).toHaveTextContent('99+');
  });

  it('should respect custom maxCount', () => {
    render(<NotificationBadge count={25} maxCount={20} />);

    const badge = screen.getByTestId('notification-badge');
    expect(badge).toHaveTextContent('20+');
  });

  it('should have proper accessibility attributes', () => {
    render(<NotificationBadge count={3} />);

    const badge = screen.getByTestId('notification-badge');
    expect(badge).toHaveAttribute('aria-label', '3 unread notifications');
    expect(badge).toHaveAttribute('aria-live', 'polite');
    expect(badge).toHaveAttribute('aria-atomic', 'true');
  });
});

describe('NotificationsTab Component', () => {
  const mockUseNotificationPreferences = {
    preferences: mockPreferences,
    updatePreferences: jest.fn(),
    isUpdating: false,
    businessId: 'business-1',
  };

  const mockErrorHandling = {
    hasError: false,
    error: null,
    executeWithRetry: jest.fn((fn) => fn()),
    handleError: jest.fn(),
    retry: jest.fn(),
    clearError: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue(mockUseNotificationPreferences);
    require('@/hooks/use-notification-error-handling').useNotificationPreferencesErrorHandling.mockReturnValue(mockErrorHandling);
  });

  it('should render notification preferences', () => {
    render(<NotificationsTab businessId="business-1" />);

    expect(screen.getByText('In-App Notification Settings')).toBeInTheDocument();
    expect(screen.getByLabelText('Enable all notifications')).toBeInTheDocument();
    expect(screen.getByLabelText(/Enable booking reminder notifications/)).toBeInTheDocument();
  });

  it('should handle preference changes', async () => {
    const user = userEvent.setup();
    const updatePreferences = jest.fn();
    
    require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
      ...mockUseNotificationPreferences,
      updatePreferences,
    });

    render(<NotificationsTab businessId="business-1" />);

    const enableSwitch = screen.getByLabelText('Enable all notifications');
    await user.click(enableSwitch);

    expect(updatePreferences).toHaveBeenCalledWith({ enabled: false });
  });

  it('should handle reminder timing changes', async () => {
    const user = userEvent.setup();
    const updatePreferences = jest.fn();
    
    require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
      ...mockUseNotificationPreferences,
      updatePreferences,
    });

    render(<NotificationsTab businessId="business-1" />);

    const select = screen.getByLabelText('Select reminder timing');
    await user.selectOptions(select, '60');

    expect(updatePreferences).toHaveBeenCalledWith({ reminderTiming: 60 });
  });

  it('should show loading states', () => {
    require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
      ...mockUseNotificationPreferences,
      isUpdating: true,
    });

    render(<NotificationsTab businessId="business-1" />);

    expect(screen.getAllByLabelText(/Updating .* setting/)).toHaveLength(1);
  });

  it('should disable controls when notifications are disabled', () => {
    require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
      ...mockUseNotificationPreferences,
      preferences: { ...mockPreferences, enabled: false },
    });

    render(<NotificationsTab businessId="business-1" />);

    const reminderSwitch = screen.getByLabelText(/Enable booking reminder notifications/);
    expect(reminderSwitch).toBeDisabled();
  });

  it('should handle error states', () => {
    require('@/hooks/use-notification-error-handling').useNotificationPreferencesErrorHandling.mockReturnValue({
      ...mockErrorHandling,
      hasError: true,
      error: { message: 'Failed to update preferences' },
    });

    render(<NotificationsTab businessId="business-1" />);

    expect(screen.getByText('Failed to update preferences')).toBeInTheDocument();
  });

  it('should have proper accessibility structure', () => {
    render(<NotificationsTab businessId="business-1" />);

    const region = screen.getByRole('region');
    expect(region).toHaveAttribute('aria-labelledby', 'notification-settings-heading');
    expect(region).toHaveAttribute('aria-describedby', 'notification-settings-description');

    const fieldset = screen.getByRole('group');
    expect(fieldset).toHaveAttribute('aria-labelledby', 'notification-types-legend');
  });
});