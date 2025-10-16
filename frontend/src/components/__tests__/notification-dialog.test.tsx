import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { NotificationDialog } from '../notification-dialog';

// Mock all UI components to avoid import issues
jest.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div data-testid="dialog-header">{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h2 data-testid="dialog-title">{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p data-testid="dialog-description">{children}</p>,
}));

jest.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; [key: string]: unknown }) => (
    <button onClick={onClick} disabled={disabled} {...props}>
      {children}
    </button>
  ),
}));

jest.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: { children: React.ReactNode }) => <span data-testid="badge">{children}</span>,
}));

jest.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children }: { children: React.ReactNode }) => <div data-testid="scroll-area">{children}</div>,
}));

// Mock the notification context
jest.mock('@/contexts/notification-context', () => ({
  useNotifications: jest.fn(),
}));

// Mock the WeekFilterService
jest.mock('@/lib/week-filter-service', () => ({
  WeekFilterService: {
    filterCurrentWeekNotifications: jest.fn(),
    getCurrentWeek: jest.fn(),
    getWeekRangeString: jest.fn(),
  },
}));

// Mock Lucide React icons
jest.mock('lucide-react', () => ({
  Bell: () => <div data-testid="bell-icon" />,
  X: () => <div data-testid="x-icon" />,
  Trash2: () => <div data-testid="trash-icon" />,
  Check: () => <div data-testid="check-icon" />,
  CheckCheck: () => <div data-testid="check-check-icon" />,
  Calendar: () => <div data-testid="calendar-icon" />,
  Clock: () => <div data-testid="clock-icon" />,
  AlertCircle: () => <div data-testid="alert-circle-icon" />,
}));

// Import mocked modules
import { useNotifications } from '@/contexts/notification-context';
import { WeekFilterService } from '@/lib/week-filter-service';

const mockUseNotifications = useNotifications as jest.MockedFunction<typeof useNotifications>;
const mockWeekFilterService = WeekFilterService as jest.Mocked<typeof WeekFilterService>;

const mockNotifications = [
  {
    id: '1',
    type: 'booking_reminder' as const,
    title: 'Upcoming appointment',
    message: 'You have an appointment in 1 hour',
    businessId: 'business-1',
    userId: 'user-1',
    timestamp: Date.now(),
    read: false,
    data: {
      customerName: 'John Doe',
      serviceName: 'Haircut',
    },
  },
  {
    id: '2',
    type: 'booking_created' as const,
    title: 'New booking',
    message: 'A new booking has been created',
    businessId: 'business-1',
    userId: 'user-1',
    timestamp: Date.now() - 60000, // 1 minute ago
    read: true,
  },
];

describe('NotificationDialog', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    businessId: 'business-1',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Mock WeekFilterService methods
    mockWeekFilterService.filterCurrentWeekNotifications.mockReturnValue(mockNotifications);
    mockWeekFilterService.getCurrentWeek.mockReturnValue({
      startDate: new Date(),
      endDate: new Date(),
    });
    mockWeekFilterService.getWeekRangeString.mockReturnValue('Dec 23 - Dec 29');
  });

  it('should render notification dialog with notifications', () => {
    mockUseNotifications.mockReturnValue({
      notifications: mockNotifications,
      unreadCount: 1,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    expect(screen.getByText('Notifications')).toBeInTheDocument();
    expect(screen.getByText('Dec 23 - Dec 29')).toBeInTheDocument();
    expect(screen.getByText('Upcoming appointment')).toBeInTheDocument();
    expect(screen.getByText('New booking')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument(); // Unread count badge
  });

  it('should show empty state when no notifications', () => {
    mockUseNotifications.mockReturnValue({
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    mockWeekFilterService.filterCurrentWeekNotifications.mockReturnValue([]);

    render(<NotificationDialog {...defaultProps} />);

    expect(screen.getByText('No notifications this week')).toBeInTheDocument();
    expect(screen.getByText(/You're all caught up!/)).toBeInTheDocument();
  });

  it('should show loading state', () => {
    mockUseNotifications.mockReturnValue({
      notifications: [],
      unreadCount: 0,
      isLoading: true,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    expect(screen.getByText('Loading notifications...')).toBeInTheDocument();
  });

  it('should call markAsRead when mark as read button is clicked', async () => {
    const mockMarkAsRead = jest.fn();
    mockUseNotifications.mockReturnValue({
      notifications: mockNotifications,
      unreadCount: 1,
      isLoading: false,
      markAsRead: mockMarkAsRead,
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    // Find the mark as read button by its screen reader text
    const markAsReadButton = screen.getByText('Mark as read');
    fireEvent.click(markAsReadButton.closest('button')!);

    await waitFor(() => {
      expect(mockMarkAsRead).toHaveBeenCalledWith('1');
    });
  });

  it('should call deleteNotification when delete button is clicked', async () => {
    const mockDeleteNotification = jest.fn();
    mockUseNotifications.mockReturnValue({
      notifications: mockNotifications,
      unreadCount: 1,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: mockDeleteNotification,
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    // Find the delete button by its screen reader text
    const deleteButtons = screen.getAllByText('Delete notification');
    fireEvent.click(deleteButtons[0].closest('button')!);

    await waitFor(() => {
      expect(mockDeleteNotification).toHaveBeenCalledWith('1');
    });
  });

  it('should call markAllAsRead when mark all as read button is clicked', async () => {
    const mockMarkAllAsRead = jest.fn();
    mockUseNotifications.mockReturnValue({
      notifications: mockNotifications,
      unreadCount: 1,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: mockMarkAllAsRead,
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    const markAllReadButton = screen.getByText('Mark all read');
    fireEvent.click(markAllReadButton);

    await waitFor(() => {
      expect(mockMarkAllAsRead).toHaveBeenCalled();
    });
  });

  it('should display notification badges for customer and service names', () => {
    mockUseNotifications.mockReturnValue({
      notifications: mockNotifications,
      unreadCount: 1,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('Haircut')).toBeInTheDocument();
  });

  it('should show different icons for different notification types', () => {
    mockUseNotifications.mockReturnValue({
      notifications: mockNotifications,
      unreadCount: 1,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    expect(screen.getByTestId('clock-icon')).toBeInTheDocument(); // booking_reminder
    expect(screen.getByTestId('calendar-icon')).toBeInTheDocument(); // booking_created
  });

  it('should not show mark all as read button when no unread notifications', () => {
    mockUseNotifications.mockReturnValue({
      notifications: mockNotifications.map(n => ({ ...n, read: true })),
      unreadCount: 0,
      isLoading: false,
      markAsRead: jest.fn(),
      markAllAsRead: jest.fn(),
      deleteNotification: jest.fn(),
      businessId: 'business-1',
      refresh: jest.fn(),
    });

    render(<NotificationDialog {...defaultProps} />);

    expect(screen.queryByText('Mark all read')).not.toBeInTheDocument();
  });
});