import React from 'react';
import { render, screen } from '@testing-library/react';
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
  ProfileDropdown: ({ user }: any) => (
    <div data-testid="profile-dropdown">
      <div data-testid="profile-user-id">{user.id}</div>
      <div data-testid="profile-user-name">{user.name}</div>
      <div data-testid="profile-user-email">{user.email}</div>
      <div data-testid="profile-user-role">{user.role}</div>
      <div data-testid="profile-user-avatar">{user.avatar || 'no-avatar'}</div>
    </div>
  ),
}));

// Mock SettingsDialog
jest.mock('../settings-dialog', () => ({
  SettingsDialog: () => null,
}));

// Mock Next.js router
jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard',
}));

describe('AppSidebar Authentication Integration', () => {
  const mockSections: SidebarSection[] = [
    {
      title: 'Main',
      items: [
        { title: 'Dashboard', href: '/dashboard', icon: Calendar },
      ],
    },
  ];

  it('works with user data from OAuth login flow', () => {
    // Simulate user data structure from OAuth login (like Google auth)
    const oauthUser = {
      id: 'oauth-user-123',
      name: 'OAuth User',
      email: 'oauth@example.com',
      role: 'owner',
    };

    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={oauthUser}
      />
    );

    expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('profile-user-id')).toHaveTextContent('oauth-user-123');
    expect(screen.getByTestId('profile-user-name')).toHaveTextContent('OAuth User');
    expect(screen.getByTestId('profile-user-email')).toHaveTextContent('oauth@example.com');
    expect(screen.getByTestId('profile-user-role')).toHaveTextContent('owner');
    expect(screen.getByTestId('profile-user-avatar')).toHaveTextContent('no-avatar');
  });

  it('works with user data from regular login flow', () => {
    // Simulate user data structure from regular login
    const regularUser = {
      id: 'regular-user-456',
      name: 'Regular User',
      email: 'regular@example.com',
      role: 'staff',
    };

    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={regularUser}
      />
    );

    expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('profile-user-id')).toHaveTextContent('regular-user-456');
    expect(screen.getByTestId('profile-user-name')).toHaveTextContent('Regular User');
    expect(screen.getByTestId('profile-user-email')).toHaveTextContent('regular@example.com');
    expect(screen.getByTestId('profile-user-role')).toHaveTextContent('staff');
  });

  it('handles user data with avatar', () => {
    // Simulate user data with avatar (future enhancement)
    const userWithAvatar = {
      id: 'user-with-avatar-789',
      name: 'Avatar User',
      email: 'avatar@example.com',
      role: 'manager',
      avatar: 'https://example.com/avatar.jpg',
    };

    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={userWithAvatar}
      />
    );

    expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('profile-user-avatar')).toHaveTextContent('https://example.com/avatar.jpg');
  });

  it('handles legacy user data without id field', () => {
    // Simulate legacy user data that might not have id field
    const legacyUser = {
      name: 'Legacy User',
      email: 'legacy@example.com',
      role: 'customer',
    };

    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        user={legacyUser}
      />
    );

    expect(screen.getByTestId('profile-dropdown')).toBeInTheDocument();
    expect(screen.getByTestId('profile-user-id')).toHaveTextContent('unknown'); // fallback value
    expect(screen.getByTestId('profile-user-name')).toHaveTextContent('Legacy User');
    expect(screen.getByTestId('profile-user-email')).toHaveTextContent('legacy@example.com');
    expect(screen.getByTestId('profile-user-role')).toHaveTextContent('customer');
  });

  it('handles different user roles correctly', () => {
    const roles = ['admin', 'owner', 'manager', 'staff', 'customer'];

    roles.forEach(role => {
      const user = {
        id: `${role}-user`,
        name: `${role} User`,
        email: `${role}@example.com`,
        role,
      };

      const { rerender } = render(
        <AppSidebar
          sections={mockSections}
          title="Test App"
          user={user}
        />
      );

      expect(screen.getByTestId('profile-user-role')).toHaveTextContent(role);

      // Clean up for next iteration
      rerender(<div />);
    });
  });
});