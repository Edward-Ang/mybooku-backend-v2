/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NotificationIcon, NotificationBadge } from '../notification-icon';
import { NotificationContextProvider } from '@/contexts/notification-context';
import { InAppNotification } from '@/types/notifications';

// Mock the notification context
const mockNotifications: InAppNotification[] = [
  {
    id: '1',
    type: 'booking_reminder',
    title: 'Booking Reminder',
    message: 'You have an appointment in 1 hour',
    bookingId: 'booking-1',
    businessId: 'business-1',
    userId: 'user-1',
    timestamp: Date.now() - 1000 * 60 * 30, // 30 minutes ago
    read: false,
    data: {
      customerName: 'John Doe',
      serviceName: 'Haircut',
      appointmentTime: '2024-01-15 14:00',
    },
  },
  {
    id: '2',
    type: 'booking_cancellation',
    title: 'Booking Cancelled',
    message: 'Your appointment has been cancelled',
    bookingId: 'booking-2',
    businessId: 'business-1',
    userId: 'user-1',
    timestamp: Date.now() - 1000 * 60 * 60, // 1 hour ago
    read: true,
  },
];

const mockContextValue = {
  notifications: mockNotifications,
  unreadCount: 1,
  preferences: {
    enabled: true,
    bookingReminders: true,
    bookingCancellations: true,
    bookingCreated: true,
    bookingUpdates: true,
    emergencyAlerts: true,
    reminderTiming: 60,
    showBadgeCount: true,
    autoMarkReadOnView: false,
  },
  isLoading: false,
  isUpdatingPreferences: false,
  error: null,
  lastFetch: Date.now(),
  currentBusinessId: 'business-1',
  markAsRead: jest.fn(),
  markAllAsRead: jest.fn(),
  deleteNotification: jest.fn(),
  updatePreferences: jest.fn(),
  loadNotifications: jest.fn(),
  refreshNotifications: jest.fn(),
  getPreferences: jest.fn(),
  getBadgeCount: jest.fn().mockReturnValue(1),
  clearBadge: jest.fn(),
  clearError: jest.fn(),
  switchBusiness: jest.fn(),
  subscribeToUpdates: jest.fn(),
};

// Mock the notification context hook
jest.mock('@/contexts/notification-context', () => ({
  ...jest.requireActual('@/contexts/notification-context'),
  useNotifications: jest.fn(),
}));

// Import the mocked function
import { useNotifications } from '@/contexts/notification-context';
const mockUseNotifications = useNotifications as jest.MockedFunction<typeof useNotifications>;

describe('NotificationIcon', () => {
  const user = userEvent.setup();
  const mockOnClick = jest.fn();
  const businessId = 'business-1';

  beforeEach(() => {
    jest.clearAllMocks();
    // Set default mock return value
    mockUseNotifications.mockReturnValue({
      notifications: mockContextValue.notifications,
      unreadCount: mockContextValue.unreadCount,
      isLoading: mockContextValue.isLoading,
      markAsRead: mockContextValue.markAsRead,
      markAllAsRead: mockContextValue.markAllAsRead,
      deleteNotification: mockContextValue.deleteNotification,
      refresh: mockContextValue.refreshNotifications,
      businessId: mockContextValue.currentBusinessId,
    });
  });

  describe('Icon Display and Badge Functionality', () => {
    it('should display notification icon with proper props', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toBeInTheDocument();
      expect(icon).toHaveAttribute('aria-label', 'View notifications (1 unread)');
    });

    it('should display badge with unread count when there are unread notifications', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveTextContent('1');
      expect(badge).toHaveAttribute('aria-label', '1 unread notifications');
    });

    it('should not display badge when there are no unread notifications', () => {
      // Mock no unread notifications
      mockUseNotifications.mockReturnValueOnce({
        notifications: [],
        unreadCount: 0,
        isLoading: false,
        markAsRead: jest.fn(),
        markAllAsRead: jest.fn(),
        deleteNotification: jest.fn(),
        refresh: jest.fn(),
        businessId: businessId,
      });

      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const badge = screen.queryByTestId('notification-badge');
      expect(badge).not.toBeInTheDocument();
    });

    it('should display "99+" when unread count exceeds 99', () => {
      // Mock high unread count
      mockUseNotifications.mockReturnValueOnce({
        notifications: mockContextValue.notifications,
        unreadCount: 150,
        isLoading: false,
        markAsRead: jest.fn(),
        markAllAsRead: jest.fn(),
        deleteNotification: jest.fn(),
        refresh: jest.fn(),
        businessId: businessId,
      });

      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveTextContent('99+');
    });

    it('should call onClick when notification icon is clicked', async () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      await user.click(icon);
      
      expect(mockOnClick).toHaveBeenCalled();
    });

    it('should handle keyboard navigation (Enter and Space)', async () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      icon.focus();
      
      // Test Enter key
      await user.keyboard('{Enter}');
      expect(mockOnClick).toHaveBeenCalled();
      
      mockOnClick.mockClear();
      
      // Test Space key
      await user.keyboard(' ');
      expect(mockOnClick).toHaveBeenCalled();
    });
  });

  describe('Badge Updates in Real-time', () => {
    it('should update badge count when notifications change', () => {
      const { rerender } = render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      // Initial state
      expect(screen.getByTestId('notification-badge')).toHaveTextContent('1');
      
      // Update mock to return different count
      mockUseNotifications.mockReturnValue({
        notifications: mockContextValue.notifications,
        unreadCount: 3,
        isLoading: false,
        markAsRead: jest.fn(),
        markAllAsRead: jest.fn(),
        deleteNotification: jest.fn(),
        refresh: jest.fn(),
        businessId: businessId,
      });
      
      rerender(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      expect(screen.getByTestId('notification-badge')).toHaveTextContent('3');
    });

    it('should hide badge when count becomes zero', () => {
      const { rerender } = render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      // Initial state with badge
      expect(screen.getByTestId('notification-badge')).toBeInTheDocument();
      
      // Update mock to return zero count
      mockUseNotifications.mockReturnValue({
        notifications: [],
        unreadCount: 0,
        isLoading: false,
        markAsRead: jest.fn(),
        markAllAsRead: jest.fn(),
        deleteNotification: jest.fn(),
        refresh: jest.fn(),
        businessId: businessId,
      });
      
      rerender(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      expect(screen.queryByTestId('notification-badge')).not.toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveAttribute('aria-label', 'View notifications (1 unread)');
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveAttribute('aria-label', '1 unread notifications');
    });

    it('should update ARIA label when no unread notifications', () => {
      mockUseNotifications.mockReturnValue({
        notifications: [],
        unreadCount: 0,
        isLoading: false,
        markAsRead: jest.fn(),
        markAllAsRead: jest.fn(),
        deleteNotification: jest.fn(),
        refresh: jest.fn(),
        businessId: businessId,
      });

      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveAttribute('aria-label', 'View notifications');
    });

    it('should be keyboard accessible', async () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      
      // Should be focusable
      icon.focus();
      expect(icon).toHaveFocus();
      
      // Should have focus-visible styles
      expect(icon).toHaveClass('focus-visible:outline-none');
    });

    it('should have proper touch targets for mobile', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveClass('touch-manipulation');
    });
  });

  describe('Theme Integration', () => {
    it('should apply theme-aware styling for light and dark modes', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveClass('hover:bg-accent', 'hover:text-accent-foreground');
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass('bg-destructive', 'text-destructive-foreground');
    });

    it('should apply custom className', () => {
      const customClass = 'custom-notification-icon';
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} className={customClass} />);
      
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveClass(customClass);
    });

    it('should have smooth transitions', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const icon = screen.getByTestId('notification-icon');
      expect(icon).toHaveClass('transition-colors', 'duration-200');
      
      const bell = icon.querySelector('[aria-hidden="true"]');
      expect(bell).toHaveClass('transition-transform', 'duration-200');
    });
  });

  describe('Animation and Visual Feedback', () => {
    it('should animate bell icon when there are unread notifications', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const bell = screen.getByTestId('notification-icon').querySelector('[aria-hidden="true"]');
      expect(bell).toHaveClass('animate-pulse');
    });

    it('should not animate bell icon when no unread notifications', () => {
      mockUseNotifications.mockReturnValue({
        notifications: [],
        unreadCount: 0,
        isLoading: false,
        markAsRead: jest.fn(),
        markAllAsRead: jest.fn(),
        deleteNotification: jest.fn(),
        refresh: jest.fn(),
        businessId: businessId,
      });

      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const bell = screen.getByTestId('notification-icon').querySelector('[aria-hidden="true"]');
      expect(bell).not.toHaveClass('animate-pulse');
    });

    it('should animate badge appearance', () => {
      render(<NotificationIcon businessId={businessId} onClick={mockOnClick} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass('animate-in', 'fade-in-0', 'zoom-in-95', 'duration-200');
    });
  });
});

describe('NotificationBadge', () => {
  describe('Badge Display Logic', () => {
    it('should display count when count is greater than 0', () => {
      render(<NotificationBadge count={5} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveTextContent('5');
    });

    it('should not render when count is 0', () => {
      render(<NotificationBadge count={0} />);
      
      const badge = screen.queryByTestId('notification-badge');
      expect(badge).not.toBeInTheDocument();
    });

    it('should display "99+" when count exceeds default maxCount', () => {
      render(<NotificationBadge count={150} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveTextContent('99+');
    });

    it('should display custom maxCount+ when count exceeds custom maxCount', () => {
      render(<NotificationBadge count={250} maxCount={200} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveTextContent('200+');
    });

    it('should display exact count when within maxCount limit', () => {
      render(<NotificationBadge count={50} maxCount={99} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveTextContent('50');
    });
  });

  describe('Styling and Accessibility', () => {
    it('should have proper ARIA label', () => {
      render(<NotificationBadge count={5} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveAttribute('aria-label', '5 unread notifications');
    });

    it('should apply theme-aware styling', () => {
      render(<NotificationBadge count={5} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass('bg-destructive', 'text-destructive-foreground');
    });

    it('should apply custom className', () => {
      const customClass = 'custom-badge';
      render(<NotificationBadge count={5} className={customClass} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass(customClass);
    });

    it('should have responsive sizing', () => {
      render(<NotificationBadge count={5} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass('sm:h-5', 'sm:w-5', 'sm:min-w-[20px]', 'sm:text-xs');
    });
  });
});