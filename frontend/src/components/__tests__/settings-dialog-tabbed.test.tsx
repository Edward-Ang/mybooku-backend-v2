import { render, screen, fireEvent } from '@testing-library/react';
import { SettingsDialog } from '@/components/settings/settings-dialog';

// Mock the theme context
jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: () => ({
    themePreferences: { mode: 'light', accentColor: 'blue' },
    updatePreferences: jest.fn(),
  }),
}));

const mockUser = {
  id: '1',
  name: 'John Doe',
  email: 'john.doe@example.com',
  role: 'owner',
  avatar: '',
  phone: '+1 (555) 123-4567',
  createdAt: '2023-01-15T00:00:00Z',
};

const mockNotificationPreferences = {
  email: {
    bookingConfirmations: true,
    bookingReminders: true,
    cancellations: true,
    systemUpdates: false,
  },
  push: {
    bookingReminders: true,
    emergencyAlerts: true,
  },
  sms: {
    bookingReminders: false,
    emergencyAlerts: true,
  },
};

describe('SettingsDialog with Tabs', () => {
  it('renders with tabbed interface', () => {
    render(
      <SettingsDialog
        open={true}
        onOpenChange={jest.fn()}
        user={mockUser}
        notificationPreferences={mockNotificationPreferences}
      />
    );

    // Check if tabs are present
    expect(screen.getByRole('tab', { name: /account settings tab/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /appearance settings tab/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /notification settings tab/i })).toBeInTheDocument();
  });

  it('switches between tabs correctly', () => {
    render(
      <SettingsDialog
        open={true}
        onOpenChange={jest.fn()}
        user={mockUser}
        notificationPreferences={mockNotificationPreferences}
      />
    );

    // Default should be Account tab - check for the tab content header instead of tab label
    expect(screen.getByRole('heading', { name: /account/i })).toBeInTheDocument();
    expect(screen.getByText('Manage your account information and preferences')).toBeInTheDocument();

    // Click on Appearance tab
    fireEvent.click(screen.getByRole('tab', { name: /appearance settings tab/i }));
    expect(screen.getByRole('heading', { name: /appearance/i })).toBeInTheDocument();
    expect(screen.getByText('Customize how your interface looks and feels')).toBeInTheDocument();

    // Click on Notifications tab
    fireEvent.click(screen.getByRole('tab', { name: /notification settings tab/i }));
    expect(screen.getByRole('heading', { name: /notifications/i })).toBeInTheDocument();
    expect(screen.getByText('Manage how and when you receive notifications')).toBeInTheDocument();
  });

  it('displays user information in Account tab', () => {
    render(
      <SettingsDialog
        open={true}
        onOpenChange={jest.fn()}
        user={mockUser}
        notificationPreferences={mockNotificationPreferences}
      />
    );

    // Check if user information is displayed
    expect(screen.getByDisplayValue('John Doe')).toBeInTheDocument();
    expect(screen.getByDisplayValue('john.doe@example.com')).toBeInTheDocument();
    expect(screen.getByDisplayValue('+1 (555) 123-4567')).toBeInTheDocument();
  });

  it('displays notification preferences in Notifications tab', () => {
    render(
      <SettingsDialog
        open={true}
        onOpenChange={jest.fn()}
        user={mockUser}
        notificationPreferences={mockNotificationPreferences}
      />
    );

    // Switch to Notifications tab
    fireEvent.click(screen.getByRole('tab', { name: /notification settings tab/i }));

    // Check if notification settings are displayed
    expect(screen.getByText('Email Notifications')).toBeInTheDocument();
    expect(screen.getByText('Push Notifications')).toBeInTheDocument();
    expect(screen.getByText('SMS Notifications')).toBeInTheDocument();
  });

  it('has responsive modal sizing classes', () => {
    const { container } = render(
      <SettingsDialog
        open={true}
        onOpenChange={jest.fn()}
        user={mockUser}
        notificationPreferences={mockNotificationPreferences}
      />
    );

    // Check if responsive classes are applied
    const dialogContent = container.querySelector('[role="dialog"]');
    expect(dialogContent).toHaveClass('w-full');
    expect(dialogContent).toHaveClass('h-full');
    expect(dialogContent).toHaveClass('sm:max-w-[500px]');
    expect(dialogContent).toHaveClass('md:max-w-[600px]');
    expect(dialogContent).toHaveClass('lg:max-w-[700px]');
  });

  it('supports keyboard navigation', () => {
    render(
      <SettingsDialog
        open={true}
        onOpenChange={jest.fn()}
        user={mockUser}
        notificationPreferences={mockNotificationPreferences}
      />
    );

    const accountTab = screen.getByRole('tab', { name: /account settings tab/i });
    const appearanceTab = screen.getByRole('tab', { name: /appearance settings tab/i });

    // Test keyboard navigation
    accountTab.focus();
    fireEvent.keyDown(accountTab, { key: 'ArrowRight' });
    expect(appearanceTab).toHaveFocus();
  });
});