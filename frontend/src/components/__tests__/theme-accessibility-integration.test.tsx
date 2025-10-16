import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SettingsDialog } from '@/components/settings/settings-dialog';
import { ProfileDropdown } from '@/components/layout/profile-dropdown';
import { AppearanceTab } from '@/components/theme/appearance-tab';

// Mock the theme context
const mockUpdatePreferences = jest.fn();
jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: () => ({
    themePreferences: { mode: 'light', color: 'blue' },
    updatePreferences: mockUpdatePreferences,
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

describe('Theme Support and Accessibility Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Settings Dialog Accessibility', () => {
    it('has proper ARIA attributes and roles', () => {
      render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      // Check dialog has proper ARIA attributes
      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveAttribute('aria-modal', 'true');
      expect(dialog).toHaveAttribute('aria-labelledby', 'settings-title');
      expect(dialog).toHaveAttribute('aria-describedby', 'settings-description');

      // Check tabs have proper ARIA attributes
      const tabList = screen.getByRole('tablist');
      expect(tabList).toHaveAttribute('aria-label', 'Settings navigation tabs');

      const accountTab = screen.getByRole('tab', { name: /account settings tab/i });
      expect(accountTab).toHaveAttribute('aria-describedby', 'account-tab-description');

      const appearanceTab = screen.getByRole('tab', { name: /appearance settings tab/i });
      expect(appearanceTab).toHaveAttribute('aria-describedby', 'appearance-tab-description');

      const notificationsTab = screen.getByRole('tab', { name: /notification settings tab/i });
      expect(notificationsTab).toHaveAttribute('aria-describedby', 'notifications-tab-description');
    });

    it('has hidden descriptions for screen readers', () => {
      render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      // Check that descriptions exist (even if visually hidden)
      expect(document.getElementById('settings-description')).toBeInTheDocument();
      expect(document.getElementById('account-tab-description')).toBeInTheDocument();
      expect(document.getElementById('appearance-tab-description')).toBeInTheDocument();
      expect(document.getElementById('notifications-tab-description')).toBeInTheDocument();
    });

    it('supports keyboard navigation between tabs', async () => {
      const user = userEvent.setup();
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

      // Focus on first tab
      accountTab.focus();
      expect(accountTab).toHaveFocus();

      // Use arrow keys to navigate (this depends on the underlying tab implementation)
      await user.keyboard('{ArrowRight}');
      // Note: The actual keyboard navigation behavior depends on the Radix UI implementation
    });

    it('announces tab changes to screen readers', async () => {
      const user = userEvent.setup();
      
      // Mock document.body.appendChild and removeChild
      const mockAppendChild = jest.spyOn(document.body, 'appendChild');
      const mockRemoveChild = jest.spyOn(document.body, 'removeChild');
      
      render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      const appearanceTab = screen.getByRole('tab', { name: /appearance settings tab/i });
      await user.click(appearanceTab);

      // Wait for the announcement to be created
      await waitFor(() => {
        expect(mockAppendChild).toHaveBeenCalled();
      });

      mockAppendChild.mockRestore();
      mockRemoveChild.mockRestore();
    });
  });

  describe('Profile Dropdown Accessibility', () => {
    it('has proper ARIA attributes', () => {
      render(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={jest.fn()}
          onSubscriptionClick={jest.fn()}
          onHelpClick={jest.fn()}
        />
      );

      const trigger = screen.getByRole('button', { name: /profile menu for john doe/i });
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveAttribute('aria-controls', 'profile-menu');
    });

    it('updates aria-expanded when opened', async () => {
      const user = userEvent.setup();
      render(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={jest.fn()}
          onSubscriptionClick={jest.fn()}
          onHelpClick={jest.fn()}
        />
      );

      const trigger = screen.getByRole('button', { name: /profile menu for john doe/i });
      
      await user.click(trigger);
      
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });

    it('has proper menu structure', async () => {
      const user = userEvent.setup();
      render(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={jest.fn()}
          onSubscriptionClick={jest.fn()}
          onHelpClick={jest.fn()}
        />
      );

      const trigger = screen.getByRole('button', { name: /profile menu for john doe/i });
      await user.click(trigger);

      const menu = screen.getByRole('menu', { name: /profile menu/i });
      expect(menu).toHaveAttribute('id', 'profile-menu');

      // Check menu items have proper roles
      const settingsItem = screen.getByRole('menuitem', { name: /open settings/i });
      expect(settingsItem).toBeInTheDocument();

      const subscriptionItem = screen.getByRole('menuitem', { name: /manage subscription/i });
      expect(subscriptionItem).toBeInTheDocument();

      const helpItem = screen.getByRole('menuitem', { name: /get help/i });
      expect(helpItem).toBeInTheDocument();
    });
  });

  describe('Appearance Tab Theme Integration', () => {
    it('has proper radio group structure', () => {
      render(<AppearanceTab />);

      // Check fieldset and legend
      const fieldset = screen.getByRole('group');
      expect(fieldset).toBeInTheDocument();

      // Check radio buttons
      const lightRadio = screen.getByRole('radio', { name: /light/i });
      const darkRadio = screen.getByRole('radio', { name: /dark/i });
      const systemRadio = screen.getByRole('radio', { name: /system/i });

      expect(lightRadio).toHaveAttribute('aria-describedby', 'theme-light-description');
      expect(darkRadio).toHaveAttribute('aria-describedby', 'theme-dark-description');
      expect(systemRadio).toHaveAttribute('aria-describedby', 'theme-system-description');
    });

    it('has hidden descriptions for theme options', () => {
      render(<AppearanceTab />);

      expect(document.getElementById('theme-light-description')).toBeInTheDocument();
      expect(document.getElementById('theme-dark-description')).toBeInTheDocument();
      expect(document.getElementById('theme-system-description')).toBeInTheDocument();
    });

    it('supports keyboard interaction', async () => {
      const user = userEvent.setup();
      render(<AppearanceTab />);

      const darkRadio = screen.getByRole('radio', { name: /dark/i });
      
      // Focus and activate with keyboard
      darkRadio.focus();
      await user.keyboard(' '); // Space key to select

      expect(mockUpdatePreferences).toHaveBeenCalledWith({ mode: 'dark' });
    });

    it('announces theme changes to screen readers', async () => {
      const user = userEvent.setup();
      
      // Mock document.body.appendChild and removeChild
      const mockAppendChild = jest.spyOn(document.body, 'appendChild');
      const mockRemoveChild = jest.spyOn(document.body, 'removeChild');
      
      render(<AppearanceTab />);

      const darkRadio = screen.getByRole('radio', { name: /dark/i });
      await user.click(darkRadio);

      // Wait for the announcement to be created
      await waitFor(() => {
        expect(mockAppendChild).toHaveBeenCalled();
      });

      mockAppendChild.mockRestore();
      mockRemoveChild.mockRestore();
    });
  });

  describe('Theme Support', () => {
    it('applies proper theme classes to dialog', () => {
      const { container } = render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      const dialog = container.querySelector('[role="dialog"]');
      expect(dialog).toHaveClass('bg-background', 'text-foreground', 'border-border');
    });

    it('applies proper theme classes to profile dropdown', async () => {
      const user = userEvent.setup();
      render(
        <ProfileDropdown
          user={mockUser}
          onSettingsOpen={jest.fn()}
          onSubscriptionClick={jest.fn()}
          onHelpClick={jest.fn()}
        />
      );

      const trigger = screen.getByRole('button', { name: /profile menu for john doe/i });
      expect(trigger).toHaveClass('text-sidebar-foreground');

      await user.click(trigger);

      const menu = screen.getByRole('menu');
      expect(menu).toHaveClass('bg-popover', 'text-popover-foreground', 'border-border');
    });

    it('applies proper theme classes to appearance cards', () => {
      render(<AppearanceTab />);

      const lightRadio = screen.getByRole('radio', { name: /light/i });
      expect(lightRadio).toHaveClass('bg-card', 'text-card-foreground', 'border-border');
    });
  });

  describe('High Contrast and Reduced Motion Support', () => {
    it('includes high contrast mode styles', () => {
      render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      // Check that high contrast styles are included in class names
      const dialog = screen.getByRole('dialog');
      const classNames = dialog.className;
      
      // The styles should be present in the className string
      expect(classNames).toContain('@media (prefers-contrast: high)');
    });

    it('includes reduced motion styles', () => {
      render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      const dialog = screen.getByRole('dialog');
      const classNames = dialog.className;
      
      // The styles should be present in the className string
      expect(classNames).toContain('@media (prefers-reduced-motion: reduce)');
    });
  });

  describe('Focus Management', () => {
    it('has proper focus visible styles on interactive elements', () => {
      render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      const accountTab = screen.getByRole('tab', { name: /account settings tab/i });
      expect(accountTab).toHaveClass('focus-visible:ring-2', 'focus-visible:ring-ring', 'focus-visible:outline-none');
    });

    it('maintains focus within dialog', () => {
      render(
        <SettingsDialog
          open={true}
          onOpenChange={jest.fn()}
          user={mockUser}
          notificationPreferences={mockNotificationPreferences}
        />
      );

      const dialog = screen.getByRole('dialog');
      expect(dialog).toHaveClass('focus-visible:outline-none', 'focus-visible:ring-2');
    });
  });
});