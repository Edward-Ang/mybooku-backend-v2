import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { AppSidebar, SidebarSection } from '../sidebar';
import { Calendar } from 'lucide-react';

// Mock the UI components
jest.mock('@/components/ui/sidebar', () => ({
  Sidebar: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar">{children}</div>,
  SidebarContent: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-content">{children}</div>,
  SidebarFooter: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-footer">{children}</div>,
  SidebarGroup: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-group">{children}</div>,
  SidebarGroupContent: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-group-content">{children}</div>,
  SidebarGroupLabel: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-group-label">{children}</div>,
  SidebarHeader: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-header">{children}</div>,
  SidebarMenu: ({ children }: { children: React.ReactNode }) => <div data-testid="sidebar-menu">{children}</div>,
  SidebarMenuButton: ({ children, asChild, isActive, tooltip, className }: any) => (
    <button data-testid="sidebar-menu-button" className={className} title={tooltip}>
      {children}
    </button>
  ),
  SidebarMenuItem: ({ children, className }: any) => <div data-testid="sidebar-menu-item" className={className}>{children}</div>,
  SidebarRail: () => <div data-testid="sidebar-rail" />,
  SidebarTrigger: ({ className }: any) => <button data-testid="sidebar-trigger" className={className}>Toggle</button>,
  useSidebar: () => ({ state: 'expanded', toggleSidebar: jest.fn() }),
}));

// Mock ProfileDropdown
jest.mock('../profile-dropdown', () => ({
  ProfileDropdown: ({ user, onSettingsOpen, onSubscriptionClick, onHelpClick }: any) => (
    <div data-testid="profile-dropdown">
      <div data-testid="profile-user-name">{user.name}</div>
      <div data-testid="profile-user-email">{user.email}</div>
      <button data-testid="settings-button" onClick={onSettingsOpen}>Settings</button>
      <button data-testid="subscription-button" onClick={onSubscriptionClick}>Subscription</button>
      <button data-testid="help-button" onClick={onHelpClick}>Help</button>
    </div>
  ),
}));

// Mock SettingsDialog
jest.mock('../settings-dialog', () => ({
  SettingsDialog: ({ open, onOpenChange, user }: any) => (
    open ? (
      <div data-testid="settings-dialog">
        <div data-testid="settings-user-name">{user?.name}</div>
        <button data-testid="close-settings" onClick={() => onOpenChange(false)}>Close</button>
      </div>
    ) : null
  ),
}));

// Mock Next.js router
jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}));

describe('AppSidebar ProfileDropdown Integration', () => {
  const mockSections: SidebarSection[] = [
    {
      title: 'Main',
      items: [
        { title: 'Dashboard', href: '/dashboard', icon: Calendar },
        { title: 'Bookings', href: '/dashboard/bookings', icon: Calendar, badge: '5' },
      ],
    },
  ];

  const mockUser = {
    id: 'user-123',
    name: 'John Doe',
    email: 'john@example.com',
    role: 'owner',
    avatar: 'https://example.com/avatar.jpg',
  };

  it('renders ProfileDropdown when user is provided', () => {
    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={mockUser}
      />
    );

    expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('profile-user-name')).toHaveTextContent('John Doe');
    expect(screen.getByTestId('profile-user-email')).toHaveTextContent('john@example.com');
  });

  it('does not render ProfileDropdown when user is not provided', () => {
    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
      />
    );

    expect(screen.queryByTestId('profile-dropdown')).not.toBeInTheDocument();
  });

  it('opens settings dialog when settings button is clicked', () => {
    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={mockUser}
      />
    );

    // Initially settings dialog should not be visible
    expect(screen.queryByTestId('settings-dialog')).not.toBeInTheDocument();

    // Click settings button
    fireEvent.click(screen.getByTestId('settings-button'));

    // Settings dialog should now be visible
    expect(screen.getByTestId('settings-dialog')).toBeInTheDocument();
    expect(screen.getByTestId('settings-user-name')).toHaveTextContent('John Doe');
  });

  it('closes settings dialog when close button is clicked', () => {
    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={mockUser}
      />
    );

    // Open settings dialog
    fireEvent.click(screen.getByTestId('settings-button'));
    expect(screen.getByTestId('settings-dialog')).toBeInTheDocument();

    // Close settings dialog
    fireEvent.click(screen.getByTestId('close-settings'));
    expect(screen.queryByTestId('settings-dialog')).not.toBeInTheDocument();
  });

  it('handles subscription and help button clicks', () => {
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={mockUser}
      />
    );

    // Click subscription button
    fireEvent.click(screen.getByTestId('subscription-button'));
    expect(consoleSpy).toHaveBeenCalledWith('Navigate to subscription page');

    // Click help button
    fireEvent.click(screen.getByTestId('help-button'));
    expect(consoleSpy).toHaveBeenCalledWith('Navigate to help page');

    consoleSpy.mockRestore();
  });

  it('converts SidebarUser to ProfileUser correctly', () => {
    const sidebarUser = {
      name: 'Jane Smith',
      email: 'jane@example.com',
      role: 'manager',
      // Missing id and avatar to test backward compatibility
    };

    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={sidebarUser}
      />
    );

    expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('profile-user-name')).toHaveTextContent('Jane Smith');
    expect(screen.getByTestId('profile-user-email')).toHaveTextContent('jane@example.com');
  });
});