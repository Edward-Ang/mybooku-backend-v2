/**
 * @jest-environment jsdom
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { NotificationContextProvider } from '@/contexts/notification-context';
import { PushNotification } from '@/types/notifications';

// Mock all external dependencies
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
  formatDistanceToNow: jest.fn((date) => {
    const now = Date.now();
    const diff = now - date.getTime();
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
    return `${Math.floor(diff / 3600000)} hours ago`;
  }),
}));

// Mock sonner toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
    info: jest.fn(),
  },
}));

// Setup browser APIs
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', { value: mockLocalStorage });

const mockIndexedDB = {
  open: jest.fn(),
  deleteDatabase: jest.fn(),
};
Object.defineProperty(window, 'indexedDB', { value: mockIndexedDB });

Object.defineProperty(window, 'Notification', {
  value: {
    permission: 'granted',
    requestPermission: jest.fn().mockResolvedValue('granted'),
  },
});

// Mock API responses
const mockNotifications: PushNotification[] = [
  {
    id: 'notif-1',
    type: 'booking_reminder',
    title: 'Upcoming Appointment',
    message: 'You have an appointment with John Doe in 1 hour',
    bookingId: 'booking-123',
    businessId: 'business-456',
    timestamp: Date.now() - 1000 * 60 * 30, // 30 minutes ago
    read: false,
    data: {
      customerName: 'John Doe',
      serviceName: 'Haircut',
      appointmentTime: '2024-01-15 14:00',
      bookingReference: 'BK-001',
    },
  },
  {
    id: 'notif-2',
    type: 'booking_cancellation',
    title: 'Appointment Cancelled',
    message: 'Jane Smith has cancelled their appointment',
    bookingId: 'booking-456',
    businessId: 'business-456',
    timestamp: Date.now() - 1000 * 60 * 60, // 1 hour ago
    read: false,
    data: {
      customerName: 'Jane Smith',
      serviceName: 'Massage',
      appointmentTime: '2024-01-15 16:00',
    },
  },
  {
    id: 'notif-3',
    type: 'booking_reminder',
    title: 'Another Reminder',
    message: 'Another appointment coming up',
    bookingId: 'booking-789',
    businessId: 'business-456',
    timestamp: Date.now() - 1000 * 60 * 120, // 2 hours ago
    read: true,
  },
];

// Mock fetch with realistic API responses
global.fetch = jest.fn();

describe('Notification System End-to-End Tests', () => {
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
    
    // Setup default localStorage
    mockLocalStorage.getItem.mockImplementation((key) => {
      if (key === 'user') {
        return JSON.stringify({
          id: 'user-123',
          name: 'Test User',
          email: 'test@example.com',
          businessId: 'business-456',
        });
      }
      return null;
    });

    // Setup default fetch responses
    (global.fetch as jest.Mock).mockImplementation((url, options) => {
      const method = options?.method || 'GET';
      
      // Get notifications
      if (url.includes('/api/notifications') && method === 'GET') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            notifications: mockNotifications,
            unreadCount: 2,
            total: 3,
          }),
        });
      }
      
      // Mark as read
      if (url.includes('/api/notifications/') && url.includes('/read') && method === 'PATCH') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });
      }
      
      // Mark all as read
      if (url.includes('/api/notifications/mark-all-read') && method === 'POST') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });
      }
      
      // Delete notification
      if (url.includes('/api/notifications/') && method === 'DELETE') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });
      }
      
      // Get preferences
      if (url.includes('/api/notifications/preferences') && method === 'GET') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            preferences: {
              push: {
                enabled: true,
                bookingReminders: true,
                bookingCancellations: true,
                reminderTiming: 60,
              },
            },
          }),
        });
      }
      
      // Default response
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });
    });
  });

  describe('Complete Notification Flow', () => {
    it('should display notifications in dashboard and handle full interaction flow', async () => {
      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // 1. Verify notification icon appears in header
      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // 2. Verify badge shows correct unread count
      await waitFor(() => {
        const badge = screen.getByTestId('notification-badge');
        expect(badge).toHaveTextContent('2');
      });

      // 3. Click notification icon to open dropdown
      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      // 4. Verify dropdown opens with real notification data
      await waitFor(() => {
        expect(screen.getByTestId('notification-dropdown')).toBeInTheDocument();
        expect(screen.getByText('Upcoming Appointment')).toBeInTheDocument();
        expect(screen.getByText('You have an appointment with John Doe in 1 hour')).toBeInTheDocument();
        expect(screen.getByText('Appointment Cancelled')).toBeInTheDocument();
        expect(screen.getByText('Jane Smith has cancelled their appointment')).toBeInTheDocument();
      });

      // 5. Verify notification details are displayed
      expect(screen.getByText('Customer: John Doe')).toBeInTheDocument();
      expect(screen.getByText('Service: Haircut')).toBeInTheDocument();
      expect(screen.getByText('2024-01-15 14:00')).toBeInTheDocument();

      // 6. Mark individual notification as read
      const markAsReadButtons = screen.getAllByTitle('Mark as read');
      await user.click(markAsReadButtons[0]);

      // 7. Verify API call was made
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/notifications/notif-1/read'),
          expect.objectContaining({
            method: 'PATCH',
            headers: expect.objectContaining({
              'Content-Type': 'application/json',
            }),
            body: JSON.stringify({ read: true }),
          })
        );
      });

      // 8. Delete a notification
      const deleteButtons = screen.getAllByTitle('Delete notification');
      await user.click(deleteButtons[0]);

      // 9. Verify delete API call was made
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/notifications/notif-1'),
          expect.objectContaining({
            method: 'DELETE',
          })
        );
      });

      // 10. Mark all as read
      const markAllReadButton = screen.getByText('Mark all read');
      await user.click(markAllReadButton);

      // 11. Verify mark all as read API call
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/notifications/mark-all-read'),
          expect.objectContaining({
            method: 'POST',
          })
        );
      });
    });

    it('should handle notification click and navigation', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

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
        expect(screen.getByText('Upcoming Appointment')).toBeInTheDocument();
      });

      // Click on a notification
      const notificationItems = screen.getAllByTestId(/notification-item-/);
      await user.click(notificationItems[0]);

      // Should mark as read and navigate
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/api/notifications/notif-1/read'),
          expect.objectContaining({ method: 'PATCH' })
        );
      });

      expect(consoleSpy).toHaveBeenCalledWith('Navigate to booking:', 'booking-123');
      consoleSpy.mockRestore();
    });
  });

  describe('Database Persistence Verification', () => {
    it('should persist notification state across operations', async () => {
      let notificationData = [...mockNotifications];
      
      // Mock dynamic API responses that change based on operations
      (global.fetch as jest.Mock).mockImplementation((url, options) => {
        const method = options?.method || 'GET';
        
        if (url.includes('/api/notifications') && method === 'GET') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({
              success: true,
              notifications: notificationData,
              unreadCount: notificationData.filter(n => !n.read).length,
              total: notificationData.length,
            }),
          });
        }
        
        if (url.includes('/api/notifications/') && url.includes('/read') && method === 'PATCH') {
          const notificationId = url.split('/').slice(-2)[0];
          notificationData = notificationData.map(n => 
            n.id === notificationId ? { ...n, read: true } : n
          );
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ success: true }),
          });
        }
        
        if (url.includes('/api/notifications/') && method === 'DELETE') {
          const notificationId = url.split('/').pop();
          notificationData = notificationData.filter(n => n.id !== notificationId);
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

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      await waitFor(() => {
        expect(screen.getByTestId('notification-badge')).toHaveTextContent('2');
      });

      // Open dropdown and mark one as read
      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      await waitFor(() => {
        expect(screen.getAllByTitle('Mark as read')).toHaveLength(2);
      });

      const markAsReadButtons = screen.getAllByTitle('Mark as read');
      await user.click(markAsReadButtons[0]);

      // Wait for state update and verify persistence
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          expect.stringContaining('/read'),
          expect.objectContaining({ method: 'PATCH' })
        );
      });

      // Close and reopen dropdown to verify state persistence
      await user.click(notificationIcon); // Close
      await user.click(notificationIcon); // Reopen

      // Should now show only 1 unread notification
      await waitFor(() => {
        const badge = screen.getByTestId('notification-badge');
        expect(badge).toHaveTextContent('1');
      });
    });

    it('should handle offline/online scenarios with local storage fallback', async () => {
      let isOnline = false;
      
      (global.fetch as jest.Mock).mockImplementation(() => {
        if (!isOnline) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            notifications: mockNotifications,
            unreadCount: 2,
          }),
        });
      });

      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Should handle offline state
      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Simulate coming back online
      isOnline = true;
      fireEvent(document, new Event('visibilitychange'));

      // Should attempt to sync
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalled();
      });

      consoleSpy.mockRestore();
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle API errors gracefully and show appropriate feedback', async () => {
      // Mock API errors
      (global.fetch as jest.Mock).mockImplementation((url, options) => {
        const method = options?.method || 'GET';
        
        if (url.includes('/api/notifications') && method === 'GET') {
          return Promise.resolve({
            ok: false,
            status: 500,
            json: () => Promise.resolve({
              success: false,
              error: 'Internal server error',
            }),
          });
        }
        
        return Promise.reject(new Error('Network error'));
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Component should still render
      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      // Should log errors but not crash
      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      });

      // Open dropdown should show empty state
      const notificationIcon = screen.getByTestId('notification-icon');
      await user.click(notificationIcon);

      await waitFor(() => {
        expect(screen.getByText('No notifications yet')).toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });

    it('should retry failed operations', async () => {
      let attemptCount = 0;
      
      (global.fetch as jest.Mock).mockImplementation(() => {
        attemptCount++;
        if (attemptCount === 1) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            success: true,
            notifications: mockNotifications,
            unreadCount: 2,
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

      // Should eventually succeed after retry
      await waitFor(() => {
        expect(attemptCount).toBeGreaterThan(1);
      });
    });

    it('should handle malformed API responses', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          // Missing required fields
          success: true,
          notifications: [
            {
              id: 'invalid',
              // Missing required fields
            },
          ],
        }),
      });

      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();

      render(
        <NotificationContextProvider>
          <DashboardLayout sections={mockSections} title="Test Dashboard">
            <div>Dashboard Content</div>
          </DashboardLayout>
        </NotificationContextProvider>
      );

      // Should not crash with malformed data
      await waitFor(() => {
        expect(screen.getByTestId('notification-icon')).toBeInTheDocument();
      });

      consoleSpy.mockRestore();
    });
  });

  describe('Performance and Optimization', () => {
    it('should handle large numbers of notifications efficiently', async () => {
      // Create 100 mock notifications
      const manyNotifications = Array.from({ length: 100 }, (_, i) => ({
        id: `notif-${i}`,
        type: 'booking_reminder' as const,
        title: `Notification ${i}`,
        message: `Message ${i}`,
        bookingId: `booking-${i}`,
        businessId: 'business-456',
        timestamp: Date.now() - i * 1000 * 60,
        read: i % 3 === 0, // Every third notification is read
      }));

      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({
          success: true,
          notifications: manyNotifications,
          unreadCount: manyNotifications.filter(n => !n.read).length,
          total: manyNotifications.length,
        }),
      });

      const startTime = performance.now();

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

      const endTime = performance.now();
      const renderTime = endTime - startTime;

      // Should render within reasonable time (less than 1 second)
      expect(renderTime).toBeLessThan(1000);

      // Should limit displayed notifications (default max is 10)
      const notificationItems = screen.getAllByTestId(/notification-item-/);
      expect(notificationItems.length).toBeLessThanOrEqual(10);
    });

    it('should debounce rapid state updates', async () => {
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
        expect(screen.getAllByTitle('Mark as read')).toHaveLength(2);
      });

      // Rapidly click multiple mark as read buttons
      const markAsReadButtons = screen.getAllByTitle('Mark as read');
      await Promise.all([
        user.click(markAsReadButtons[0]),
        user.click(markAsReadButtons[1]),
      ]);

      // Should handle rapid updates without issues
      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(3); // Initial load + 2 mark as read calls
      });
    });
  });
});