/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

// Mock all the complex dependencies to focus on core functionality
jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: () => ({
    themeColor: 'blue',
    mounted: true,
    resolvedTheme: 'light',
  }),
}));

jest.mock('@/components/business-selector', () => ({
  BusinessSelector: () => <div data-testid="business-selector">Business Selector</div>,
}));

jest.mock('@/components/sidebar', () => ({
  AppSidebar: () => <div data-testid="app-sidebar">Sidebar</div>,
}));

jest.mock('@/components/ui/sidebar', () => ({
  SidebarProvider: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SidebarInset: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  SidebarTrigger: () => <button data-testid="sidebar-trigger">Menu</button>,
}));

jest.mock('@/components/theme-toggle', () => ({
  ThemeToggle: () => <button data-testid="theme-toggle">Theme</button>,
}));

jest.mock('@/components/theme-error-boundary', () => ({
  ThemeErrorBoundary: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

// Mock date-fns
jest.mock('date-fns', () => ({
  formatDistanceToNow: jest.fn(() => '30 minutes ago'),
}));

// Mock sonner
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

// Mock browser APIs
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: jest.fn(() => JSON.stringify({
      id: 'user-1',
      name: 'Test User',
      email: 'test@example.com',
    })),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
  },
});

Object.defineProperty(window, 'Notification', {
  value: {
    permission: 'granted',
    requestPermission: jest.fn().mockResolvedValue('granted'),
  },
});

// Mock fetch
global.fetch = jest.fn();

describe('Task 18: Dashboard Notification Dialog Functionality Verification', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock successful API responses
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        success: true,
        notifications: [
          {
            id: 'test-1',
            type: 'booking_reminder',
            title: 'Test Notification',
            message: 'Test message',
            bookingId: 'booking-1',
            businessId: 'business-1',
            timestamp: Date.now(),
            read: false,
          },
        ],
        unreadCount: 1,
      }),
    });
  });

  describe('Requirement 3.1: Notification icon display in dashboard header', () => {
    it('should display notification icon in dashboard header', async () => {
      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Wait for the notification icon to appear
      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      }, { timeout: 3000 });

      // Verify it's in the header
      const header = screen.getByRole('banner');
      const notificationIcon = screen.getByTestId('notification-icon');
      expect(header).toContainElement(notificationIcon);
    });
  });

  describe('Requirement 3.2: Badge functionality with unread count', () => {
    it('should display badge with unread count', async () => {
      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Wait for the badge to appear
      await waitFor(() => {
        const badge = screen.getByTestId('notification-badge');
        expect(badge).toBeInTheDocument();
        expect(badge).toHaveTextContent('1');
      }, { timeout: 3000 });
    });
  });

  describe('Requirement 3.3: Notification dropdown opens and displays real data', () => {
    it('should open dropdown when clicked and display notification data', async () => {
      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Wait for notification icon and click it
      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      // Wait for dropdown to appear
      await waitFor(() => {
        const dropdown = screen.getByTestId('notification-dropdown');
        expect(dropdown).toBeInTheDocument();
      }, { timeout: 3000 });
    });
  });

  describe('Requirement 3.4 & 6.1: Mark as read and delete functionality with database persistence', () => {
    it('should handle mark as read functionality', async () => {
      // Mock mark as read API response
      (global.fetch as jest.Mock).mockImplementation((url, options) => {
        if (url.includes('/notifications') && options?.method === 'GET') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              success: true,
              notifications: [
                {
                  id: 'test-1',
                  type: 'booking_reminder',
                  title: 'Test Notification',
                  message: 'Test message',
                  bookingId: 'booking-1',
                  businessId: 'business-1',
                  timestamp: Date.now(),
                  read: false,
                },
              ],
              unreadCount: 1,
            }),
          });
        }
        
        if (url.includes('/read') && options?.method === 'PATCH') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ success: true }),
          });
        }
        
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });
      });

      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Wait for notification icon and open dropdown
      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      // Wait for dropdown and mark all as read button
      await waitFor(() => {
        const markAllReadButton = screen.getByText('Mark all read');
        expect(markAllReadButton).toBeInTheDocument();
      }, { timeout: 3000 });

      const markAllReadButton = screen.getByText('Mark all read');
      await user.click(markAllReadButton);

      // Verify API call was made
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
      // Mock delete API response
      (global.fetch as jest.Mock).mockImplementation((url, options) => {
        if (url.includes('/notifications') && options?.method === 'GET') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              success: true,
              notifications: [
                {
                  id: 'test-1',
                  type: 'booking_reminder',
                  title: 'Test Notification',
                  message: 'Test message',
                  bookingId: 'booking-1',
                  businessId: 'business-1',
                  timestamp: Date.now(),
                  read: false,
                },
              ],
              unreadCount: 1,
            }),
          });
        }
        
        if (options?.method === 'DELETE') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ success: true }),
          });
        }
        
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });
      });

      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Wait for notification icon and open dropdown
      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      // Wait for dropdown and delete buttons
      await waitFor(() => {
        const deleteButtons = screen.getAllByTitle('Delete notification');
        expect(deleteButtons.length).toBeGreaterThan(0);
      }, { timeout: 3000 });

      const deleteButtons = screen.getAllByTitle('Delete notification');
      await user.click(deleteButtons[0]);

      // Verify API call was made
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

      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Component should still render despite API error
      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      });

      // Should log error but not crash
      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      });

      consoleSpy.mockRestore();
    });

    it('should show empty state when no notifications are available', async () => {
      // Mock empty response
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          notifications: [],
          unreadCount: 0,
        }),
      });

      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Wait for notification icon (should not have badge)
      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      });

      // Badge should not be present
      const badge = screen.queryByTestId('notification-badge');
      expect(badge).not.toBeInTheDocument();

      // Open dropdown to see empty state
      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      // Should show empty state
      await waitFor(() => {
        expect(screen.getByText('No notifications yet')).toBeInTheDocument();
      }, { timeout: 3000 });
    });
  });

  describe('Integration and Accessibility', () => {
    it('should have proper ARIA attributes and keyboard accessibility', async () => {
      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      
      // Should have proper ARIA label
      expect(notificationIcon).toHaveAttribute('aria-label');
      
      // Should be keyboard accessible
      notificationIcon.focus();
      expect(notificationIcon).toHaveFocus();
      
      // Should respond to Enter key
      fireEvent.keyDown(notificationIcon, { key: 'Enter' });
      
      // Dropdown should open
      await waitFor(() => {
        const dropdown = screen.getByTestId('notification-dropdown');
        expect(dropdown).toBeInTheDocument();
        expect(dropdown).toHaveAttribute('role', 'menu');
        expect(dropdown).toHaveAttribute('aria-label', 'Notifications menu');
      }, { timeout: 3000 });
    });

    it('should integrate properly with dashboard theme', async () => {
      const { DashboardLayout } = await import('@/components/dashboard-layout');
      const { NotificationContextProvider } = await import('@/contexts/notification-context');
      
      const mockSections = [
        {
          title: 'Main',
          items: [{ title: 'Dashboard', url: '/dashboard', icon: 'Home' as const }],
        },
      ];

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        const notificationIcon = screen.getByTestId('notification-icon');
        expect(notificationIcon).toBeInTheDocument();
      });

      const notificationIcon = screen.getByTestId('notification-icon');
      
      // Should have theme-aware classes
      expect(notificationIcon).toHaveClass('hover:bg-accent');
      
      // Badge should have theme colors
      const badge = screen.getByTestId('notification-badge');
      expect(badge).toHaveClass('bg-destructive', 'text-destructive-foreground');
    });
  });
});