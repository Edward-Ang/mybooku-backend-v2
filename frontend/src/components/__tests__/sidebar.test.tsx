import { render, screen } from '@testing-library/react';
import { AppSidebar, SidebarSection } from '../sidebar';
import { Calendar } from 'lucide-react';

// Mock the sidebar provider and hooks
jest.mock('@/components/ui/sidebar', () => ({
  Sidebar: ({ children, ...props }: any) => <div data-testid="sidebar" {...props}>{children}</div>,
  SidebarContent: ({ children }: any) => <div data-testid="sidebar-content">{children}</div>,
  SidebarFooter: ({ children }: any) => <div data-testid="sidebar-footer">{children}</div>,
  SidebarGroup: ({ children }: any) => <div data-testid="sidebar-group">{children}</div>,
  SidebarGroupContent: ({ children }: any) => <div data-testid="sidebar-group-content">{children}</div>,
  SidebarGroupLabel: ({ children, className }: any) => <div data-testid="sidebar-group-label" className={className}>{children}</div>,
  SidebarHeader: ({ children }: any) => <div data-testid="sidebar-header">{children}</div>,
  SidebarMenu: ({ children }: any) => <div data-testid="sidebar-menu">{children}</div>,
  SidebarMenuButton: ({ children, tooltip, className, ...props }: any) => (
    <div data-testid="sidebar-menu-button" className={className} title={tooltip} {...props}>
      {children}
    </div>
  ),
  SidebarMenuItem: ({ children, className }: any) => <div data-testid="sidebar-menu-item" className={className}>{children}</div>,
  SidebarRail: () => <div data-testid="sidebar-rail" />,
  SidebarTrigger: ({ className }: any) => <div data-testid="sidebar-trigger" className={className} />,
  useSidebar: () => ({ state: 'collapsed', toggleSidebar: jest.fn() }),
}));

// Mock Next.js router
jest.mock('next/navigation', () => ({
  usePathname: () => '/dashboard/bookings',
}));

describe('AppSidebar', () => {
  const mockSections: SidebarSection[] = [
    {
      title: 'Business',
      items: [
        {
          title: 'Bookings',
          href: '/dashboard/bookings',
          icon: Calendar,
          badge: 5,
        },
      ],
    },
  ];

  it('shows booking badge on icon when sidebar is collapsed', () => {
    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        logoUrl="/test-logo.png"
      />
    );

    // Check that both badges are present (one for expanded, one for collapsed)
    const badges = screen.getAllByText('5');
    expect(badges).toHaveLength(2);
    
    // Find the collapsed badge (should have specific classes and theme colors, and be non-blocking)
    const collapsedBadge = badges.find(badge => 
      badge.closest('span')?.classList.contains('hidden') &&
      badge.closest('span')?.classList.contains('group-data-[collapsible=icon]:flex') &&
      badge.closest('span')?.classList.contains('bg-primary') &&
      badge.closest('span')?.classList.contains('pointer-events-none')
    );
    expect(collapsedBadge).toBeInTheDocument();
    
    // Find the expanded badge (should be hidden when collapsed and use theme colors)
    const expandedBadge = badges.find(badge => 
      badge.closest('span')?.classList.contains('group-data-[collapsible=icon]:hidden') &&
      badge.closest('span')?.classList.contains('bg-primary')
    );
    expect(expandedBadge).toBeInTheDocument();
  });

  it('shows booking badge in expanded state', () => {
    render(
      <AppSidebar
        sections={mockSections}
        title="Test App"
        logoUrl="/test-logo.png"
      />
    );

    // Check that both badges are present (one hidden, one visible)
    const badges = screen.getAllByText('5');
    expect(badges).toHaveLength(2);
    
    // The expanded badge should have the class that hides it when collapsed
    const expandedBadge = badges.find(badge => 
      badge.closest('span')?.classList.contains('group-data-[collapsible=icon]:hidden')
    );
    expect(expandedBadge).toBeInTheDocument();
    
    // The collapsed badge should be hidden by default but shown when collapsed and non-blocking
    const collapsedBadge = badges.find(badge => 
      badge.closest('span')?.classList.contains('hidden') &&
      badge.closest('span')?.classList.contains('group-data-[collapsible=icon]:flex') &&
      badge.closest('span')?.classList.contains('bg-primary') &&
      badge.closest('span')?.classList.contains('pointer-events-none')
    );
    expect(collapsedBadge).toBeInTheDocument();
  });

  it('does not show badge when count is 0', () => {
    const sectionsWithoutBadge: SidebarSection[] = [
      {
        title: 'Business',
        items: [
          {
            title: 'Bookings',
            href: '/dashboard/bookings',
            icon: Calendar,
            // No badge property
          },
        ],
      },
    ];

    render(
      <AppSidebar
        sections={sectionsWithoutBadge}
        title="Test App"
        logoUrl="/test-logo.png"
      />
    );

    // Should not find any badge elements
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    expect(screen.queryByText('5')).not.toBeInTheDocument();
  });
});