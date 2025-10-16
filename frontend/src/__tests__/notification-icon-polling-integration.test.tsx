/**
 * Integration tests for NotificationIcon with Smart Polling
 * Verifies that the notification icon correctly integrates with the polling system
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NotificationIcon } from '@/components/notification/notification-icon';
import { NotificationContextProvider } from '@/contexts/notification-context';
import { inAppNotificationService } from '@/lib/in-app-notification-service';

// Mock the notification service
jest.mock('@/lib/in-app-notification-service', () => ({
  inAppNotificationService: {
    getUnreadCount: jest.fn(),
    getNotifications: jest.fn(),
    getPreferences: jest.fn(),
    subscribeToUpdates: jest.fn(() => () => {}),
  },
}));

// Mock the notification error handling hook
jest.mock('@/hooks/use-notification-error-handling', () => ({
  useNotificationOperationErrorHandling: () => ({
    hasError: false,
    error: null,
    retry: jest.fn(),
    clearError: jest.fn(),
  }),
}));

// Mock timers
jest.useFakeTimers();

const mockBusinessId = 'test-business-123';

const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <NotificationContextProvider>
    {children}
  </NotificationContextProvider>
);

describe('NotificationIcon with Smart Polling Integration', () => {
  const mockOnClick = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock service responses
    (inAppNotificationService.getUnreadCount as jest.Mock).mockResolvedValue(3);
    (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue({
      notifications: [],
      unreadCount: 3,
      totalCount: 3,
      hasMore: false,
    });
    (inAppNotificationService.getPreferences as jest.Mock).mockResolvedValue({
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

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    jest.useFakeTimers();
  });

  it('should start polling when component mounts', async () => {
    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Should start polling and fetch count immediately
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
    });

    // Should also load full notifications for context initialization
    await waitFor(() => {
      expect(inAppNotificationService.getNotifications).toHaveBeenCalledWith(mockBusinessId);
    });
  });

  it('should display badge count from polling', async () => {
    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for polling to fetch count and update badge
    await waitFor(() => {
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveTextContent('3');
    });
  });

  it('should continue polling every minute', async () => {
    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for initial load
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(1);
    });

    // Clear mock calls
    jest.clearAllMocks();

    // Fast-forward 60 seconds
    jest.advanceTimersByTime(60000);

    // Should have polled again
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
    });
  });

  it('should notify polling manager when dialog opens', async () => {
    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for initial load
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalled();
    });

    // Clear mock calls
    jest.clearAllMocks();

    // Click the notification icon (opens dialog)
    const icon = screen.getByTestId('notification-icon');
    fireEvent.click(icon);

    expect(mockOnClick).toHaveBeenCalled();

    // Fast-forward 60 seconds - should not poll while dialog is "open"
    jest.advanceTimersByTime(60000);

    // Should not have polled (dialog is open)
    expect(inAppNotificationService.getUnreadCount).not.toHaveBeenCalled();
  });

  it('should handle network connectivity changes', async () => {
    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for initial load
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalled();
    });

    // Clear mock calls
    jest.clearAllMocks();

    // Simulate going offline
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: false,
    });

    fireEvent(window, new Event('offline'));

    // Fast-forward 60 seconds - should not poll while offline
    jest.advanceTimersByTime(60000);

    expect(inAppNotificationService.getUnreadCount).not.toHaveBeenCalled();

    // Come back online
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true,
    });

    fireEvent(window, new Event('online'));

    // Should immediately fetch when coming back online
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
    });
  });

  it('should handle polling errors gracefully', async () => {
    // Mock error response
    const error = new Error('Network error');
    (inAppNotificationService.getUnreadCount as jest.Mock).mockRejectedValue(error);

    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Should attempt to fetch count
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
    });

    // Icon should still be rendered (error handling is internal)
    expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
  });

  it('should update badge when count changes', async () => {
    let currentCount = 3;
    (inAppNotificationService.getUnreadCount as jest.Mock).mockImplementation(() => 
      Promise.resolve(currentCount)
    );

    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for initial badge
    await waitFor(() => {
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveTextContent('3');
    });

    // Change count
    currentCount = 7;

    // Fast-forward to next poll
    jest.advanceTimersByTime(60000);

    // Badge should update
    await waitFor(() => {
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveTextContent('7');
    });
  });

  it('should hide badge when count is zero', async () => {
    (inAppNotificationService.getUnreadCount as jest.Mock).mockResolvedValue(0);

    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for polling to complete
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalled();
    });

    // Badge should not be present
    expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
  });

  it('should handle business ID changes', async () => {
    const { rerender } = render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for initial polling
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
    });

    // Clear mocks
    jest.clearAllMocks();

    // Change business ID
    const newBusinessId = 'new-business-456';
    rerender(
      <TestWrapper>
        <NotificationIcon
          businessId={newBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Should start polling for new business
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(newBusinessId);
    });
  });
});

describe('NotificationIcon Accessibility with Polling', () => {
  const mockOnClick = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (inAppNotificationService.getUnreadCount as jest.Mock).mockResolvedValue(5);
    (inAppNotificationService.getNotifications as jest.Mock).mockResolvedValue({
      notifications: [],
      unreadCount: 5,
      totalCount: 5,
      hasMore: false,
    });
    (inAppNotificationService.getPreferences as jest.Mock).mockResolvedValue({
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

  it('should have correct aria-label with count from polling', async () => {
    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for polling to update count
    await waitFor(() => {
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveAttribute('aria-label', 'View notifications - 5 unread notifications');
    });
  });

  it('should update aria-label when count changes from polling', async () => {
    let currentCount = 1;
    (inAppNotificationService.getUnreadCount as jest.Mock).mockImplementation(() => 
      Promise.resolve(currentCount)
    );

    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for initial count
    await waitFor(() => {
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveAttribute('aria-label', 'View notifications - 1 unread notification');
    });

    // Change count
    currentCount = 3;

    // Fast-forward to next poll
    jest.advanceTimersByTime(60000);

    // Aria-label should update
    await waitFor(() => {
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveAttribute('aria-label', 'View notifications - 3 unread notifications');
    });
  });

  it('should have correct aria-label when no unread notifications', async () => {
    (inAppNotificationService.getUnreadCount as jest.Mock).mockResolvedValue(0);

    render(
      <TestWrapper>
        <NotificationIcon
          businessId={mockBusinessId}
          onClick={mockOnClick}
        />
      </TestWrapper>
    );

    // Wait for polling to complete
    await waitFor(() => {
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveAttribute('aria-label', 'View notifications - no unread notifications');
    });
  });
});