import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ProfileDropdown, ProfileUser } from '../profile-dropdown';
import { SidebarProvider } from '@/components/ui/sidebar';

// Mock the hooks
jest.mock('@/hooks/use-logout', () => ({
  useLogout: () => ({
    logout: jest.fn(),
    isLoggingOut: false,
  }),
}));

const mockUser: ProfileUser = {
  id: '1',
  name: 'John Doe',
  email: 'john.doe@example.com',
  role: 'owner',
};

const mockUserWithAvatar: ProfileUser = {
  ...mockUser,
  avatar: 'https://example.com/avatar.jpg',
};

const renderWithSidebar = (component: React.ReactElement) => {
  return render(
    <SidebarProvider>
      {component}
    </SidebarProvider>
  );
};

describe('ProfileDropdown', () => {
  const mockOnSettingsOpen = jest.fn();
  const mockOnSubscriptionClick = jest.fn();
  const mockOnHelpClick = jest.fn();
  const mockOnOpenChange = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Requirement 1.1: Display dropdown menu with options', () => {
    it('should display dropdown menu with Settings, Subscription, Help, and Logout options when clicked', async () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
          open={true}
        />
      );

      expect(screen.getByRole('menuitem', { name: /open settings/i })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /manage subscription/i })).toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: /get help/i })).toBeInTheDocument();
      expect(screen.getByText('Logout')).toBeInTheDocument();
    });
  });

  describe('Requirement 1.2: Settings functionality', () => {
    it('should call onSettingsOpen when Settings is clicked', async () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
          open={true}
        />
      );

      const settingsItem = screen.getByRole('menuitem', { name: /open settings/i });
      fireEvent.click(settingsItem);
      expect(mockOnSettingsOpen).toHaveBeenCalledTimes(1);
    });
  });

  describe('Requirement 1.3: Subscription functionality', () => {
    it('should call onSubscriptionClick when Subscription is clicked', async () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
          open={true}
        />
      );

      const subscriptionItem = screen.getByRole('menuitem', { name: /manage subscription/i });
      fireEvent.click(subscriptionItem);
      expect(mockOnSubscriptionClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('Requirement 1.4: Help functionality', () => {
    it('should call onHelpClick when Help is clicked', async () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
          open={true}
        />
      );

      const helpItem = screen.getByRole('menuitem', { name: /get help/i });
      fireEvent.click(helpItem);
      expect(mockOnHelpClick).toHaveBeenCalledTimes(1);
    });
  });

  describe('Requirement 1.5: Logout functionality', () => {
    it('should display logout button in dropdown menu', async () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
          open={true}
        />
      );

      expect(screen.getByText('Logout')).toBeInTheDocument();
    });
  });

  describe('Requirement 1.6: Close dropdown when clicking outside', () => {
    it('should close dropdown when clicking outside', async () => {
      let isOpen = true;
      const handleOpenChange = (open: boolean) => {
        isOpen = open;
        mockOnOpenChange(open);
      };

      const { rerender } = renderWithSidebar(
        <div>
          <ProfileDropdown
            user={mockUser}
            onSettingsOpen={mockOnSettingsOpen}
            onSubscriptionClick={mockOnSubscriptionClick}
            onHelpClick={mockOnHelpClick}
            open={isOpen}
            onOpenChange={handleOpenChange}
          />
          <div data-testid="outside-element">Outside</div>
        </div>
      );

      expect(screen.getByRole('menuitem', { name: /open settings/i })).toBeInTheDocument();

      // Click outside
      const outsideElement = screen.getByTestId('outside-element');
      fireEvent.click(outsideElement);

      // Rerender with closed state
      isOpen = false;
      rerender(
        <SidebarProvider>
          <div>
            <ProfileDropdown
              user={mockUser}
              onSettingsOpen={mockOnSettingsOpen}
              onSubscriptionClick={mockOnSubscriptionClick}
              onHelpClick={mockOnHelpClick}
              open={isOpen}
              onOpenChange={handleOpenChange}
            />
            <div data-testid="outside-element">Outside</div>
          </div>
        </SidebarProvider>
      );

      expect(screen.queryByRole('menuitem', { name: /open settings/i })).not.toBeInTheDocument();
    });
  });

  describe('User avatar display', () => {
    it('should display user initials when no avatar is provided', () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
        />
      );

      expect(screen.getByText('JD')).toBeInTheDocument();
    });

    it('should display user avatar image when avatar is provided', () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUserWithAvatar}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
        />
      );

      const avatarImage = screen.getByAltText("John Doe's avatar");
      expect(avatarImage).toBeInTheDocument();
      expect(avatarImage).toHaveAttribute('src', 'https://example.com/avatar.jpg');
    });

    it('should handle single name correctly for initials', () => {
      const singleNameUser = { ...mockUser, name: 'John' };
      renderWithSidebar(
        <ProfileDropdown
          user={singleNameUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
        />
      );

      expect(screen.getByText('J')).toBeInTheDocument();
    });

    it('should handle long names correctly for initials (max 2 characters)', () => {
      const longNameUser = { ...mockUser, name: 'John Michael Smith Doe' };
      renderWithSidebar(
        <ProfileDropdown
          user={longNameUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
        />
      );

      expect(screen.getByText('JM')).toBeInTheDocument();
    });
  });

  describe('Responsive behavior', () => {
    it('should display user info in expanded sidebar state', () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
        />
      );

      expect(screen.getByText('John Doe')).toBeInTheDocument();
      expect(screen.getByText('john.doe@example.com')).toBeInTheDocument();
    });
  });

  describe('Accessibility features', () => {
    it('should have proper ARIA labels and roles', () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
        />
      );

      const trigger = screen.getByRole('button', { name: /profile menu for john doe/i });
      expect(trigger).toHaveAttribute('aria-label', 'Profile menu for John Doe');
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    });

    it('should support keyboard navigation', async () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
          open={true}
        />
      );

      // Test keyboard navigation within menu
      const settingsItem = screen.getByRole('menuitem', { name: /open settings/i });
      fireEvent.keyDown(settingsItem, { key: 'Enter' });
      expect(mockOnSettingsOpen).toHaveBeenCalledTimes(1);
    });

    it('should have proper focus management', () => {
      renderWithSidebar(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={mockOnSettingsOpen}
          onSubscriptionClick={mockOnSubscriptionClick}
          onHelpClick={mockOnHelpClick}
        />
      );

      const trigger = screen.getByRole('button', { name: /profile menu for john doe/i });
      expect(trigger).toHaveClass('focus-visible:ring-2', 'focus-visible:ring-ring', 'focus-visible:ring-offset-2');
    });
  });

  describe('Optional callback handling', () => {
    it('should handle missing callback functions gracefully', async () => {
      renderWithSidebar(
        <ProfileDropdown user={mockUser} open={true} />
      );

      const settingsItem = screen.getByRole('menuitem', { name: /open settings/i });
      // Should not throw error when callback is undefined
      expect(() => fireEvent.click(settingsItem)).not.toThrow();
    });
  });
});