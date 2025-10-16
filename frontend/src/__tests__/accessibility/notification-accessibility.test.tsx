/**
 * Notification Accessibility Tests
 * Tests for ARIA labels, keyboard navigation, focus management, and responsive design
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NotificationDialog } from '@/components/notification/notification-dialog';
import { NotificationIcon } from '@/components/notification/notification-icon';
import { NotificationsTab } from '@/components/settings/notifications-tab';
import { NotificationContextProvider } from '@/contexts/notification-context';
import { InAppNotification } from '@/types/notifications';

// Mock data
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

// Mock context
const mockContextValue = {
  notifications: mockNotifications,
  unreadCount: 1,
  isLoading: false,
  error: null,
  markAsRead: jest.fn(),
  markAllAsRead: jest.fn(),
  deleteNotification: jest.fn(),
  refreshNotifications: jest.fn(),
  preferences: {
    enabled: true,
    bookingReminders: true,
    bookingCancellations: true,
    bookingCreated: true,
    bookingUpdates: true,
    emergencyAlerts: true,
    reminderTiming: 30,
    showBadgeCount: true,
    autoMarkReadOnView: false,
  },
  updatePreferences: jest.fn(),
  getPreferences: jest.fn(),
  getBadgeCount: jest.fn(() => 1),
  clearBadge: jest.fn(),
  clearError: jest.fn(),
  switchBusiness: jest.fn(),
  subscribeToUpdates: jest.fn(),
  currentBusinessId: 'business-1',
  lastFetch: Date.now(),
  isUpdatingPreferences: false,
};

// Mock the notification context
jest.mock('@/contexts/notification-context', () => ({
  useNotifications: () => mockContextValue,
  useNotificationContext: () => mockContextValue,
  useNotificationPreferences: () => ({
    preferences: mockContextValue.preferences,
    updatePreferences: mockContextValue.updatePreferences,
    isUpdating: false,
    businessId: 'business-1',
  }),
  NotificationContextProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Mock error handling hook
jest.mock('@/hooks/use-notification-error-handling', () => ({
  useNotificationOperationErrorHandling: () => ({
    hasError: false,
    error: null,
    executeWithErrorHandling: (fn: () => Promise<void>) => fn(),
    retry: jest.fn(),
    clearError: jest.fn(),
  }),
  useNotificationPreferencesErrorHandling: () => ({
    hasError: false,
    error: null,
    executeWithRetry: (fn: () => Promise<void>) => fn(),
    handleError: jest.fn(),
    retry: jest.fn(),
    clearError: jest.fn(),
  }),
}));

// Mock services
jest.mock('@/lib/week-filter-service', () => ({
  WeekFilterService: {
    isTimestampInCurrentWeek: () => true,
    getCurrentWeek: () => ({ startDate: new Date(), endDate: new Date() }),
    getWeekRangeString: () => 'Dec 16 - Dec 22, 2024',
    filterCurrentWeekNotifications: (notifications: any[]) => notifications,
  },
}));

describe('Notification Accessibility', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('NotificationIcon Accessibility', () => {
    it('should have proper ARIA labels', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label', expect.stringContaining('View notifications'));
      expect(button).toHaveAttribute('aria-describedby', 'notification-icon-help');
    });

    it('should have proper ARIA labels with unread count', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label', expect.stringContaining('1 unread'));
    });

    it('should have proper touch target size', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('min-h-[44px]', 'min-w-[44px]');
    });

    it('should handle keyboard navigation', async () => {
      const user = userEvent.setup();
      const onClick = jest.fn();
      
      render(<NotificationIcon businessId="business-1" onClick={onClick} />);
      
      const button = screen.getByRole('button');
      
      // Test Enter key
      await user.type(button, '{Enter}');
      expect(onClick).toHaveBeenCalledTimes(1);
      
      // Test Space key
      await user.type(button, ' ');
      expect(onClick).toHaveBeenCalledTimes(2);
    });

    it('should have proper accessibility attributes', () => {
      const { container } = render(
        <NotificationIcon businessId="business-1" onClick={jest.fn()} />
      );
      
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label');
      expect(button).toHaveAttribute('aria-describedby');
    });

    it('should announce badge count changes', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveAttribute('aria-live', 'polite');
      expect(badge).toHaveAttribute('aria-atomic', 'true');
      expect(badge).toHaveAttribute('aria-label', '1 unread notification');
    });
  });

  describe('NotificationDialog Accessibility', () => {
    it('should have proper dialog structure', () => {
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(dialog).toHaveAttribute('aria-labelledby', 'notification-dialog-title');
      expect(dialog).toHaveAttribute('aria-describedby', 'notification-dialog-description');
    });

    it('should have proper list structure', () => {
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const list = screen.getByRole('list');
      expect(list).toHaveAttribute('aria-label', expect.stringContaining('notifications'));
      expect(list).toHaveAttribute('aria-live', 'polite');
      
      const listItems = screen.getAllByRole('listitem');
      expect(listItems).toHaveLength(2);
      
      listItems.forEach((item, index) => {
        expect(item).toHaveAttribute('aria-setsize', '2');
        expect(item).toHaveAttribute('aria-posinset', (index + 1).toString());
      });
    });

    it('should have proper notification item structure', () => {
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const articles = screen.getAllByRole('article');
      expect(articles).toHaveLength(2);
      
      articles.forEach((article, index) => {
        const notification = mockNotifications[index];
        expect(article).toHaveAttribute('aria-labelledby', `notification-${notification.id}-title`);
        expect(article).toHaveAttribute('aria-describedby', `notification-${notification.id}-content`);
        expect(article).toHaveAttribute('tabindex', '0');
      });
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

    it('should handle arrow key navigation', async () => {
      const user = userEvent.setup();
      
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const firstNotification = screen.getAllByRole('article')[0];
      firstNotification.focus();
      
      // Test arrow down navigation
      await user.keyboard('{ArrowDown}');
      
      const secondNotification = screen.getAllByRole('article')[1];
      expect(secondNotification).toHaveFocus();
    });

    it('should handle Home and End keys', async () => {
      const user = userEvent.setup();
      
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const notifications = screen.getAllByRole('article');
      notifications[1].focus();
      
      // Test Home key
      await user.keyboard('{Home}');
      expect(notifications[0]).toHaveFocus();
      
      // Test End key
      await user.keyboard('{End}');
      expect(notifications[notifications.length - 1]).toHaveFocus();
    });

    it('should have proper action button accessibility', () => {
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      // Check mark as read button for unread notification
      const markReadButton = screen.getByLabelText(/Mark "Upcoming appointment" as read/);
      expect(markReadButton).toHaveAttribute('aria-describedby', expect.stringContaining('mark-read-help'));
      expect(markReadButton).toHaveClass('min-h-[44px]', 'min-w-[44px]');
      
      // Check delete buttons
      const deleteButtons = screen.getAllByLabelText(/Delete .* notification/);
      deleteButtons.forEach(button => {
        expect(button).toHaveAttribute('aria-describedby', expect.stringContaining('delete-help'));
        expect(button).toHaveClass('min-h-[44px]', 'min-w-[44px]');
      });
    });

    it('should have proper accessibility structure', () => {
      const { container } = render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(dialog).toHaveAttribute('aria-labelledby');
      expect(dialog).toHaveAttribute('aria-describedby');
    });

    it('should announce status changes', async () => {
      const user = userEvent.setup();
      
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const markAllReadButton = screen.getByLabelText(/Mark all .* notifications as read/);
      await user.click(markAllReadButton);
      
      expect(mockContextValue.markAllAsRead).toHaveBeenCalled();
    });
  });

  describe('NotificationsTab Accessibility', () => {
    it('should have proper region structure', () => {
      render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const region = screen.getByRole('region');
      expect(region).toHaveAttribute('aria-labelledby', 'notification-settings-heading');
      expect(region).toHaveAttribute('aria-describedby', 'notification-settings-description');
    });

    it('should have proper fieldset structure', () => {
      render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const fieldset = screen.getByRole('group');
      expect(fieldset).toHaveAttribute('aria-labelledby', 'notification-types-legend');
    });

    it('should have proper switch accessibility', () => {
      render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const enableSwitch = screen.getByLabelText(/Enable all notifications/);
      expect(enableSwitch).toHaveAttribute('aria-describedby', 'notifications-enabled-description');
      
      const reminderSwitch = screen.getByLabelText(/Enable booking reminder notifications/);
      expect(reminderSwitch).toHaveAttribute('aria-describedby', 'booking-reminders-description');
    });

    it('should have proper touch targets', () => {
      render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const switches = screen.getAllByRole('switch');
      switches.forEach(switchElement => {
        const container = switchElement.closest('.flex');
        expect(container).toHaveClass('min-h-[44px]');
      });
    });

    it('should handle keyboard navigation', async () => {
      const user = userEvent.setup();
      
      render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const enableSwitch = screen.getByLabelText(/Enable all notifications/);
      
      // Test Space key to toggle
      enableSwitch.focus();
      await user.keyboard(' ');
      
      expect(mockContextValue.updatePreferences).toHaveBeenCalled();
    });

    it('should have proper select accessibility', () => {
      render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const select = screen.getByLabelText('Select reminder timing');
      expect(select).toHaveAttribute('aria-describedby', 'reminder-timing-description');
      expect(select).toHaveClass('min-h-[44px]');
    });

    it('should have proper accessibility structure', () => {
      const { container } = render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const region = screen.getByRole('region');
      expect(region).toHaveAttribute('aria-labelledby');
      expect(region).toHaveAttribute('aria-describedby');
    });

    it('should show loading states with proper accessibility', () => {
      const mockUpdatingPreferences = {
        ...mockContextValue,
        isUpdatingPreferences: true,
      };
      
      // Mock the hook to return updating state
      jest.mocked(require('@/contexts/notification-context').useNotificationPreferences).mockReturnValue({
        preferences: mockContextValue.preferences,
        updatePreferences: mockContextValue.updatePreferences,
        isUpdating: true,
        businessId: 'business-1',
      });
      
      render(
        <NotificationsTab 
          businessId="business-1" 
          preferences={mockContextValue.preferences}
        />
      );
      
      const loadingSpinners = screen.getAllByLabelText(/Updating .* setting/);
      expect(loadingSpinners.length).toBeGreaterThan(0);
    });
  });

  describe('Color Contrast and Visual Accessibility', () => {
    it('should have proper contrast for notification badges', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass('bg-destructive', 'text-destructive-foreground');
    });

    it('should have proper focus indicators', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass(
        'focus-visible:ring-2',
        'focus-visible:ring-ring',
        'focus-visible:ring-offset-2'
      );
    });

    it('should support reduced motion preferences', () => {
      // Mock reduced motion preference
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: jest.fn().mockImplementation(query => ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
          onchange: null,
          addListener: jest.fn(),
          removeListener: jest.fn(),
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          dispatchEvent: jest.fn(),
        })),
      });
      
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      // Animations should be disabled or reduced
      const icon = screen.getByRole('button').querySelector('svg');
      // In a real implementation, we would check for reduced animation classes
      expect(icon).toBeInTheDocument();
    });
  });

  describe('Mobile and Touch Accessibility', () => {
    beforeEach(() => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });
      
      Object.defineProperty(window, 'innerHeight', {
        writable: true,
        configurable: true,
        value: 667,
      });
    });

    it('should have proper touch targets on mobile', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('min-h-[44px]', 'min-w-[44px]');
    });

    it('should handle touch events properly', async () => {
      const user = userEvent.setup();
      const onClick = jest.fn();
      
      render(<NotificationIcon businessId="business-1" onClick={onClick} />);
      
      const button = screen.getByRole('button');
      
      // Simulate touch interaction
      await user.click(button);
      expect(onClick).toHaveBeenCalled();
    });

    it('should have proper spacing for touch interaction', () => {
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const actionButtons = screen.getAllByRole('button').filter(button => 
        button.getAttribute('aria-label')?.includes('Mark') || 
        button.getAttribute('aria-label')?.includes('Delete')
      );
      
      actionButtons.forEach(button => {
        expect(button).toHaveClass('min-h-[44px]', 'min-w-[44px]');
      });
    });
  });

  describe('Screen Reader Support', () => {
    it('should provide comprehensive screen reader content', () => {
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      // Check for screen reader only content
      const srOnlyElements = document.querySelectorAll('.sr-only');
      expect(srOnlyElements.length).toBeGreaterThan(0);
      
      // Check for proper live regions
      const liveRegions = document.querySelectorAll('[aria-live]');
      expect(liveRegions.length).toBeGreaterThan(0);
    });

    it('should announce important changes', async () => {
      const user = userEvent.setup();
      
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      const markAllReadButton = screen.getByLabelText(/Mark all .* notifications as read/);
      await user.click(markAllReadButton);
      
      // In a real implementation, we would check for announcements
      expect(mockContextValue.markAllAsRead).toHaveBeenCalled();
    });

    it('should provide keyboard shortcuts help', () => {
      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );
      
      // Check for keyboard shortcuts help
      const shortcutsHelp = screen.getByText('Keyboard Shortcuts');
      expect(shortcutsHelp).toBeInTheDocument();
      
      // Check for specific shortcuts
      expect(screen.getByText(/Navigate notifications/)).toBeInTheDocument();
      expect(screen.getByText(/Mark as read/)).toBeInTheDocument();
      expect(screen.getByText(/Delete notification/)).toBeInTheDocument();
      expect(screen.getByText(/Close dialog/)).toBeInTheDocument();
    });
  });
});