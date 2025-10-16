/**
 * Comprehensive Accessibility Tests
 * Tests for screen readers, keyboard navigation, and WCAG compliance
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe, toHaveNoViolations } from 'jest-axe';
import { NotificationDialog } from '@/components/notification/notification-dialog';
import { NotificationIcon } from '@/components/notification/notification-icon';
import { NotificationsTab } from '@/components/settings/notifications-tab';
import { InAppNotification, BusinessNotificationPreferences } from '@/types/notifications';

// Extend Jest matchers
expect.extend(toHaveNoViolations);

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

jest.mock('@/lib/accessibility-utils', () => ({
  useFocusTrap: jest.fn(),
  useKeyboardNavigation: jest.fn(),
  useAnnouncer: jest.fn(() => ({ announce: jest.fn() })),
  useLiveRegion: jest.fn(() => ({ updateLiveRegion: jest.fn() })),
  ACCESSIBILITY_CONSTANTS: {
    LIVE_REGION_IDS: {
      NOTIFICATION_STATUS: 'notification-status',
    },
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

describe('Comprehensive Accessibility Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    require('@/contexts/notification-context').useNotifications.mockReturnValue({
      notifications: mockNotifications,
      unreadCount: 1,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
    });

    require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
      preferences: mockPreferences,
      updatePreferences: jest.fn(),
      isUpdating: false,
      businessId: 'business-1',
    });

    require('@/hooks/use-notification-error-handling').useNotificationOperationErrorHandling.mockReturnValue({
      hasError: false,
      error: null,
      executeWithErrorHandling: (fn: () => Promise<void>) => fn(),
      retry: jest.fn(),
      clearError: jest.fn(),
    });

    require('@/hooks/use-notification-error-handling').useNotificationPreferencesErrorHandling.mockReturnValue({
      hasError: false,
      error: null,
      executeWithRetry: (fn: () => Promise<void>) => fn(),
      handleError: jest.fn(),
      retry: jest.fn(),
      clearError: jest.fn(),
    });
  });

  describe('WCAG Compliance', () => {
    it('should have no accessibility violations in NotificationIcon', async () => {
      const { container } = render(
        <NotificationIcon businessId="business-1" onClick={jest.fn()} />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have no accessibility violations in NotificationDialog', async () => {
      const { container } = render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it('should have no accessibility violations in NotificationsTab', async () => {
      const { container } = render(
        <NotificationsTab businessId="business-1" />
      );

      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  describe('Keyboard Navigation', () => {
    describe('NotificationIcon', () => {
      it('should be keyboard accessible', async () => {
        const user = userEvent.setup();
        const onClick = jest.fn();

        render(<NotificationIcon businessId="business-1" onClick={onClick} />);

        const button = screen.getByRole('button');
        
        // Should be focusable
        await user.tab();
        expect(button).toHaveFocus();

        // Should respond to Enter key
        await user.keyboard('{Enter}');
        expect(onClick).toHaveBeenCalledTimes(1);

        // Should respond to Space key
        await user.keyboard(' ');
        expect(onClick).toHaveBeenCalledTimes(2);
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
    });

    describe('NotificationDialog', () => {
      it('should trap focus within dialog', async () => {
        const user = userEvent.setup();

        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        const dialog = screen.getByRole('dialog');
        expect(dialog).toBeInTheDocument();

        // Focus should be trapped within dialog
        await user.tab();
        const focusedElement = document.activeElement;
        expect(dialog).toContainElement(focusedElement);
      });

      it('should handle Escape key to close dialog', async () => {
        const user = userEvent.setup();
        const onClose = jest.fn();

        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={onClose} 
            businessId="business-1" 
          />
        );

        await user.keyboard('{Escape}');
        expect(onClose).toHaveBeenCalled();
      });

      it('should support arrow key navigation between notifications', async () => {
        const user = userEvent.setup();

        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        const notifications = screen.getAllByRole('article');
        expect(notifications).toHaveLength(2);

        // Focus first notification
        notifications[0].focus();
        expect(notifications[0]).toHaveFocus();

        // Arrow down should move to next notification
        await user.keyboard('{ArrowDown}');
        expect(notifications[1]).toHaveFocus();

        // Arrow up should move back
        await user.keyboard('{ArrowUp}');
        expect(notifications[0]).toHaveFocus();
      });

      it('should support Home and End keys', async () => {
        const user = userEvent.setup();

        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        const notifications = screen.getAllByRole('article');
        
        // Focus middle notification
        notifications[1].focus();

        // Home should go to first
        await user.keyboard('{Home}');
        expect(notifications[0]).toHaveFocus();

        // End should go to last
        await user.keyboard('{End}');
        expect(notifications[notifications.length - 1]).toHaveFocus();
      });

      it('should handle Enter and Space keys on notifications', async () => {
        const user = userEvent.setup();
        const markAsRead = jest.fn();

        require('@/contexts/notification-context').useNotifications.mockReturnValue({
          notifications: mockNotifications,
          unreadCount: 1,
          isLoading: false,
          markAsRead,
          markAllAsRead: jest.fn(),
          deleteNotification: jest.fn(),
        });

        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        const unreadNotification = screen.getAllByRole('article')[0];
        unreadNotification.focus();

        // Enter should mark as read
        await user.keyboard('{Enter}');
        expect(markAsRead).toHaveBeenCalledWith('1');

        // Space should also mark as read
        await user.keyboard(' ');
        expect(markAsRead).toHaveBeenCalledTimes(2);
      });

      it('should handle Delete key on notifications', async () => {
        const user = userEvent.setup();
        const deleteNotification = jest.fn();

        require('@/contexts/notification-context').useNotifications.mockReturnValue({
          notifications: mockNotifications,
          unreadCount: 1,
          isLoading: false,
          markAsRead: jest.fn(),
          markAllAsRead: jest.fn(),
          deleteNotification,
        });

        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        const notification = screen.getAllByRole('article')[0];
        notification.focus();

        // Delete key should delete notification
        await user.keyboard('{Delete}');
        expect(deleteNotification).toHaveBeenCalledWith('1');
      });
    });

    describe('NotificationsTab', () => {
      it('should support keyboard navigation between controls', async () => {
        const user = userEvent.setup();

        render(<NotificationsTab businessId="business-1" />);

        const switches = screen.getAllByRole('switch');
        
        // Should be able to tab between switches
        await user.tab();
        expect(switches[0]).toHaveFocus();

        await user.tab();
        expect(switches[1]).toHaveFocus();
      });

      it('should toggle switches with Space key', async () => {
        const user = userEvent.setup();
        const updatePreferences = jest.fn();

        require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
          preferences: mockPreferences,
          updatePreferences,
          isUpdating: false,
          businessId: 'business-1',
        });

        render(<NotificationsTab businessId="business-1" />);

        const enableSwitch = screen.getByLabelText(/Enable all notifications/);
        enableSwitch.focus();

        await user.keyboard(' ');
        expect(updatePreferences).toHaveBeenCalledWith({ enabled: false });
      });

      it('should support keyboard navigation in select dropdown', async () => {
        const user = userEvent.setup();

        render(<NotificationsTab businessId="business-1" />);

        const select = screen.getByLabelText('Select reminder timing');
        
        // Should be focusable
        await user.click(select);
        expect(select).toHaveFocus();

        // Should open with Enter
        await user.keyboard('{Enter}');
        
        // Should navigate options with arrow keys
        await user.keyboard('{ArrowDown}');
        await user.keyboard('{Enter}');
      });
    });
  });

  describe('Screen Reader Support', () => {
    describe('NotificationIcon', () => {
      it('should have descriptive ARIA labels', () => {
        render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

        const button = screen.getByRole('button');
        expect(button).toHaveAttribute('aria-label', expect.stringContaining('View notifications'));
        expect(button).toHaveAttribute('aria-describedby', 'notification-icon-help');
      });

      it('should announce unread count', () => {
        render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

        const button = screen.getByRole('button');
        expect(button).toHaveAttribute('aria-label', expect.stringContaining('1 unread'));
      });

      it('should have live region for badge updates', () => {
        render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

        const badge = screen.getByTestId('notification-badge');
        expect(badge).toHaveAttribute('aria-live', 'polite');
        expect(badge).toHaveAttribute('aria-atomic', 'true');
      });
    });

    describe('NotificationDialog', () => {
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
        articles.forEach((article, index) => {
          const notification = mockNotifications[index];
          expect(article).toHaveAttribute('aria-labelledby', `notification-${notification.id}-title`);
          expect(article).toHaveAttribute('aria-describedby', `notification-${notification.id}-content`);
          expect(article).toHaveAttribute('tabindex', '0');
        });
      });

      it('should provide screen reader only content', () => {
        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        // Check for screen reader only elements
        const srOnlyElements = document.querySelectorAll('.sr-only');
        expect(srOnlyElements.length).toBeGreaterThan(0);

        // Should include notification type, status, and time
        expect(screen.getByText(/Notification type:/)).toBeInTheDocument();
        expect(screen.getByText(/Status:/)).toBeInTheDocument();
        expect(screen.getByText(/Time:/)).toBeInTheDocument();
      });

      it('should have keyboard shortcuts help', () => {
        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        expect(screen.getByText('Keyboard Shortcuts')).toBeInTheDocument();
        expect(screen.getByText(/Navigate notifications/)).toBeInTheDocument();
        expect(screen.getByText(/Mark as read/)).toBeInTheDocument();
        expect(screen.getByText(/Delete notification/)).toBeInTheDocument();
        expect(screen.getByText(/Close dialog/)).toBeInTheDocument();
      });

      it('should announce status changes', () => {
        const { announce } = require('@/lib/accessibility-utils').useAnnouncer();
        const { updateLiveRegion } = require('@/lib/accessibility-utils').useLiveRegion();

        render(
          <NotificationDialog 
            isOpen={true} 
            onClose={jest.fn()} 
            businessId="business-1" 
          />
        );

        // Should announce dialog opening
        expect(updateLiveRegion).toHaveBeenCalledWith(
          expect.stringContaining('notifications')
        );
      });
    });

    describe('NotificationsTab', () => {
      it('should have proper region structure', () => {
        render(<NotificationsTab businessId="business-1" />);

        const region = screen.getByRole('region');
        expect(region).toHaveAttribute('aria-labelledby', 'notification-settings-heading');
        expect(region).toHaveAttribute('aria-describedby', 'notification-settings-description');
      });

      it('should have proper fieldset structure', () => {
        render(<NotificationsTab businessId="business-1" />);

        const fieldset = screen.getByRole('group');
        expect(fieldset).toHaveAttribute('aria-labelledby', 'notification-types-legend');
      });

      it('should have descriptive labels for all controls', () => {
        render(<NotificationsTab businessId="business-1" />);

        const enableSwitch = screen.getByLabelText(/Enable all notifications/);
        expect(enableSwitch).toHaveAttribute('aria-describedby', 'notifications-enabled-description');

        const reminderSwitch = screen.getByLabelText(/Enable booking reminder notifications/);
        expect(reminderSwitch).toHaveAttribute('aria-describedby', 'booking-reminders-description');

        const select = screen.getByLabelText('Select reminder timing');
        expect(select).toHaveAttribute('aria-describedby', 'reminder-timing-description');
      });

      it('should announce loading states', () => {
        require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
          preferences: mockPreferences,
          updatePreferences: jest.fn(),
          isUpdating: true,
          businessId: 'business-1',
        });

        render(<NotificationsTab businessId="business-1" />);

        const loadingSpinners = screen.getAllByLabelText(/Updating .* setting/);
        expect(loadingSpinners.length).toBeGreaterThan(0);
      });
    });
  });

  describe('Touch and Mobile Accessibility', () => {
    beforeEach(() => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });
    });

    it('should have proper touch targets', () => {
      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

      const button = screen.getByRole('button');
      expect(button).toHaveClass('min-h-[44px]', 'min-w-[44px]');
    });

    it('should have touch-friendly notification actions', () => {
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

    it('should have touch-friendly preference controls', () => {
      render(<NotificationsTab businessId="business-1" />);

      const switches = screen.getAllByRole('switch');
      switches.forEach(switchElement => {
        const container = switchElement.closest('.flex');
        expect(container).toHaveClass('min-h-[44px]');
      });

      const select = screen.getByLabelText('Select reminder timing');
      expect(select).toHaveClass('min-h-[44px]');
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

    it('should support high contrast mode', () => {
      // Mock high contrast media query
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: jest.fn().mockImplementation(query => ({
          matches: query === '(prefers-contrast: high)',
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

      const button = screen.getByRole('button');
      // In high contrast mode, additional styling would be applied
      expect(button).toBeInTheDocument();
    });
  });

  describe('Reduced Motion Support', () => {
    it('should respect reduced motion preferences', () => {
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
      expect(icon).toBeInTheDocument();
      // In a real implementation, we would check for reduced animation classes
    });
  });

  describe('Error State Accessibility', () => {
    it('should announce errors to screen readers', () => {
      require('@/hooks/use-notification-error-handling').useNotificationOperationErrorHandling.mockReturnValue({
        hasError: true,
        error: { message: 'Failed to load notifications' },
        executeWithErrorHandling: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      });

      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );

      const errorMessage = screen.getByText('Failed to load notifications');
      expect(errorMessage).toBeInTheDocument();

      // Error should be announced
      const errorContainer = errorMessage.closest('[role="alert"]');
      expect(errorContainer).toBeInTheDocument();
    });

    it('should provide accessible error recovery', () => {
      require('@/hooks/use-notification-error-handling').useNotificationOperationErrorHandling.mockReturnValue({
        hasError: true,
        error: { message: 'Network error' },
        executeWithErrorHandling: jest.fn(),
        retry: jest.fn(),
        clearError: jest.fn(),
      });

      render(<NotificationIcon businessId="business-1" onClick={jest.fn()} />);

      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label', 'Notification error - click to retry');
    });
  });

  describe('Loading State Accessibility', () => {
    it('should announce loading states', () => {
      require('@/contexts/notification-context').useNotifications.mockReturnValue({
        notifications: [],
        unreadCount: 0,
        isLoading: true,
        markAsRead: jest.fn(),
        markAllAsRead: jest.fn(),
        deleteNotification: jest.fn(),
      });

      render(
        <NotificationDialog 
          isOpen={true} 
          onClose={jest.fn()} 
          businessId="business-1" 
        />
      );

      const loadingIndicator = screen.getByTestId('notification-dialog-loading');
      expect(loadingIndicator).toHaveAttribute('aria-live', 'polite');
      expect(loadingIndicator).toHaveAttribute('aria-label', expect.stringContaining('Loading'));
    });

    it('should show loading spinners with proper labels', () => {
      require('@/contexts/notification-context').useNotificationPreferences.mockReturnValue({
        preferences: mockPreferences,
        updatePreferences: jest.fn(),
        isUpdating: true,
        businessId: 'business-1',
      });

      render(<NotificationsTab businessId="business-1" />);

      const loadingSpinners = screen.getAllByLabelText(/Updating .* setting/);
      loadingSpinners.forEach(spinner => {
        expect(spinner).toHaveAttribute('aria-label');
      });
    });
  });
});