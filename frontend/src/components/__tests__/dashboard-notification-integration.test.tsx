/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardLayout } from '../dashboard-layout';
import { NotificationContextProvider } from '@/contexts/notification-context';
import { PushNotification } from '@/types/notifications';

// Mock the theme context
jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: () => ({
    themeColor: 'blue',
    mounted: true,
    resolvedTheme: 'light',
  }),
}));

// Mock the business selector
jest.mock('../business-selector', () => ({
  BusinessSelector: () => <div data-testid="business-selector">Business Selector</div>,
}));

// Mock the sidebar
jest.mock('../sidebar', () => ({
  AppSidebar: () => <div data-testid="app-sidebar">Sidebar</div>,
}));

// Mock the sidebar UI components
jest.mock('@/components/ui/sidebar', () => ({
  SidebarProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SidebarInset: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SidebarTrigger: () => <button data-testid="sidebar-trigger">Menu</button>,
}));

// Mock the theme toggle
jest.mock('../theme-toggle', () => ({
  ThemeToggle: () => <button data-testid="theme-toggle">Theme</button>,
}));

// Mock the theme error boundary
jest.mock('../theme-error-boundary', () => ({
  ThemeErrorBoundary: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Mock IndexedDB
const mockIndexedDB = {
  open: jest.fn(),
  deleteDatabase: jest.fn(),
};
Object.defineProperty(window, 'indexedDB', {
  value: mockIndexedDB,
});

// Mock Notification API
Object.defineProperty(window, 'Notification', {
  value: {
    permission: 'granted',
    requestPermission: jest.fn().mockResolvedValue('granted'),
  },
});

// Mock fetch for API calls
global.fetch = jest.fn();

const mockNotifications: PushNotification[] = [
  {
    id: '1',
    type: 'booking_reminder',
    title: 'Booking Reminder',
    message: 'You have an appointment in 1 hour',
    bookingId: 'booking-1',
    businessId: 'business-1',
    timestamp: Date.now() - 1000 * 60 * 30,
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
    timestamp: Date.now() - 1000 * 60 * 60,
    read: true,
  },
];

describe('Dashboard Notification Integration', () => {
  const user = userEvent.setup();
  const mockSections = [
    {
      title: 'Main',
      items: [
        { title: 'Dashboard', url: '/dashboard', icon: 'Home' as const },
      ],
    },
  ];

  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(JSON.stringify({
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
    }));

    // Mock successful API responses
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        success: true,
        notifications: mockNotifications,
        unreadCount: 1,
      }),
    });
  });

  describe('Notification Icon in Dashboard Header', () => {
    it('should display notification icon in dashboard header beside theme toggle', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Wait for component to mount and context to initialize
      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const header = screen.getByRole('banner');
      const notificationIcon = screen.getByTestId('notification-icon');
      const themeToggle = screen.getByTestId('theme-toggle');

      // Verify notification icon is in the header
      expect(header).toContainElement(notificationIcon);
      expect(header).toContainElement(themeToggle);

      // Verify proper positioning (notification icon should be before theme toggle)
      const headerButtons = header.querySelectorAll('button');
      const notificationIndex = Array.from(headerButtons).indexOf(notificationIcon);
      const themeIndex = Array.from(headerButtons).indexOf(themeToggle);
      
      expect(notificationIndex).toBeLessThan(themeIndex);
    });

    it('should display badge with unread count', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-badge')).toBeInTheDocument();
      });

      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveTextContent('1');
    });

    it('should integrate properly with existing header elements', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Verify all header elements are present
      expect(screen.getByTestId('business-selector')).toBeInTheDocument();
      expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      expect(screen.getByTestId('theme-toggle')).toBeInTheDocument();
      expect(screen.getByText('Web')).toBeInTheDocument(); // Globe button
    });
  });

  describe('Notification Dropdown Functionality', () => {
    it('should open dropdown when notification icon is clicked', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      // Dropdown should open and display notifications
      await waitFor(() => {
        expect(screen.getByTestId('notification-dropdown')).toBeInTheDocument();
      });
    });

    it('should display real notification data in dropdown', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      await waitFor(() => {
        expect(screen.getByText('Booking Reminder')).toBeInTheDocument();
        expect(screen.getByText('You have an appointment in 1 hour')).toBeInTheDocument();
      });
    });

    it('should handle mark as read functionality', async () => {
      // Mock the mark as read API call
      (global.fetch as jest.Mock).mockImplementation((url) => {
        if (url.includes('/notifications/') && url.includes('/read')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ success: true }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            notifications: mockNotifications,
            unreadCount: 1,
          }),
        });
      });

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      await waitFor(() => {
        expect(screen.getByText('Mark all read')).toBeInTheDocument();
      });

      const markAllReadButton = screen.getByText('Mark all read');
      await user.click(markAllReadButton);

      // Should make API call to mark as read
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/notifications/mark-all-read'),
          expect.objectContaining({
            method: 'POST',
          })
        );
      });
    });

    it('should handle delete functionality', async () => {
      // Mock the delete API call
      (global.fetch as jest.Mock).mockImplementation((url, options) => {
        if (options?.method === 'DELETE' && url.includes('/notifications/')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ success: true }),
          });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            notifications: mockNotifications,
            unreadCount: 1,
          }),
        });
      });

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      await waitFor(() => {
        expect(screen.getAllByTitle('Delete notification')).toHaveLength(2);
      });

      const deleteButtons = screen.getAllByTitle('Delete notification');
      await user.click(deleteButtons[0]);

      // Should make API call to delete notification
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/notifications/'),
          expect.objectContaining({
            method: 'DELETE',
          })
        );
      });
    });
  });

  describe('Error Handling When Backend Services Are Unavailable', () => {
    it('should handle API errors gracefully', async () => {
      // Mock API failure
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Component should still render despite API error
      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Should log error but not crash
      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      });

      consoleSpy.mockRestore();
    });

    it('should show loading state when backend is slow', async () => {
      // Mock slow API response
      let resolvePromise: (value: any) => void;
      const slowPromise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      (global.fetch as jest.Mock).mockReturnValue(slowPromise);

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      // Should show loading state
      await waitFor(() => {
        expect(screen.getByText('Loading notifications...')).toBeInTheDocument();
      });

      // Resolve the promise
      resolvePromise!({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          notifications: [],
          unreadCount: 0,
        }),
      });

      // Should show empty state after loading
      await waitFor(() => {
        expect(screen.getByText('No notifications yet')).toBeInTheDocument();
      });
    });

    it('should handle 500 server errors', async () => {
      // Mock server error
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Internal server error' }),
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Should handle error gracefully
      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      });

      consoleSpy.mockRestore();
    });

    it('should fallback to localStorage when IndexedDB fails', async () => {
      // Mock IndexedDB failure
      mockIndexedDB.open.mockImplementation(() => {
        throw new Error('IndexedDB not available');
      });

      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Should warn about IndexedDB failure but continue working
      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalledWith(
          expect.stringContaining('IndexedDB not available'),
          expect.any(Error)
        );
      });

      consoleSpy.mockRestore();
    });

    it('should handle network timeouts', async () => {
      // Mock network timeout
      (global.fetch as jest.Mock).mockImplementation(() => 
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), 100)
        )
      );

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Should handle timeout gracefully
      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      }, { timeout: 2000 });

      consoleSpy.mockRestore();
    });
  });

  describe('Database Persistence Integration', () => {
    it('should persist notification state across page reloads', async () => {
      // Mock localStorage with existing notification data
      mockLocalStorage.getItem.mockImplementation((key) => {
        if (key === 'user') {
          return JSON.stringify({
            id: 'user-1',
            name: 'Test User',
            email: 'test@example.com',
          });
        }
        if (key === 'notification_preferences') {
          return JSON.stringify({
            push: { enabled: true, bookingReminders: true },
          });
        }
        return null;
      });

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Should load persisted data
      expect(mockLocalStorage.getItem).toHaveBeenCalledWith('notification_preferences');
    });

    it('should sync with server when coming back online', async () => {
      // Mock offline then online scenario
      let callCount = 0;
      (global.fetch as jest.Mock).mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            notifications: mockNotifications,
            unreadCount: 1,
          }),
        });
      });

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Simulate coming back online by triggering visibility change
      fireEvent(document, new Event('visibilitychange'));

      // Should attempt to sync with server
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2);
      });
    });
  });

  describe('Responsive Design Integration', () => {
    it('should work properly on mobile devices', async () => {
      // Mock mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      });

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      
      // Should have touch-friendly classes
      expect(notificationIcon).toHaveClass('touch-manipulation');
      
      // Should be properly sized for mobile
      expect(notificationIcon).toHaveClass('h-8', 'w-8');
    });

    it('should position dropdown correctly on different screen sizes', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      await waitFor(() => {
        expect(screen.getByTestId('notification-dropdown')).toBeInTheDocument();
      });

      const dropdown = screen.getByTestId('notification-dropdown');
      
      // Should have responsive width classes
      expect(dropdown).toHaveClass('w-80', 'sm:w-96', 'max-w-[calc(100vw-2rem)]');
    });
  });

  describe('Theme Integration', () => {
    it('should apply theme-aware styling to notification components', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      
      // Should have theme-aware hover states
      expect(notificationIcon).toHaveClass('hover:bg-accent', 'hover:text-accent-foreground');

      // Badge should use theme colors
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass('bg-destructive', 'text-destructive-foreground');
    });

    it('should maintain theme consistency when dropdown opens', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      await waitFor(() => {
        expect(screen.getByTestId('notification-dropdown')).toBeInTheDocument();
      });

      const dropdown = screen.getByTestId('notification-dropdown');
      
      // Should use theme-aware background and text colors
      expect(dropdown).toHaveClass('bg-popover', 'text-popover-foreground');
    });
  });
});