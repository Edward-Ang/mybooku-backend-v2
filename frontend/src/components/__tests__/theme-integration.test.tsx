/**
 * Theme Integration Test Suite
 * 
 * Integration tests for theme application flow across components
 */

import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'next-themes';
import { CustomThemeProvider } from '../../contexts/theme-context';
import { SettingsDialog } from '../settings-dialog';
import { AppearanceTab } from '../appearance-tab';
import { ThemeColorPicker } from '../theme-color-picker';
import { ThemePersistence } from '../../lib/theme-persistence';

// Mock next-themes
const mockSetTheme = jest.fn();
jest.mock('next-themes', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="next-theme-provider">{children}</div>,
  useTheme: () => ({
    theme: 'system',
    setTheme: mockSetTheme,
    resolvedTheme: 'light',
  }),
}));

// Mock theme persistence
jest.mock('../../lib/theme-persistence', () => ({
  ThemePersistence: {
    loadThemePreferences: jest.fn(),
    saveThemePreferences: jest.fn(),
    clearThemePreferences: jest.fn(),
    isStorageAvailable: jest.fn(() => true),
  },
}));

// Mock theme utilities
jest.mock('../../lib/theme-utils', () => ({
  initializeTheme: jest.fn(() => ({
    mode: 'system',
    color: 'blue',
    timestamp: Date.now(),
  })),
  safeApplyThemeColor: jest.fn().mockReturnValue(true),
}));

// Mock theme colors
const mockApplyThemeColor = jest.fn();
jest.mock('../../lib/theme-colors', () => ({
  ...jest.requireActual('../../lib/theme-colors'),
  applyThemeColor: mockApplyThemeColor,
}));

// Test wrapper component
const TestWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider>
    <CustomThemeProvider>
      {children}
    </CustomThemeProvider>
  </ThemeProvider>
);

// Component that displays current theme state
const ThemeStateDisplay = () => {
  const { useCustomTheme } = require('../../contexts/theme-context');
  const { themeColor, themePreferences, mounted } = useCustomTheme();

  if (!mounted) return <div data-testid="loading">Loading...</div>;

  return (
    <div>
      <div data-testid="current-color">{themeColor}</div>
      <div data-testid="current-mode">{themePreferences.mode}</div>
    </div>
  );
};

describe('Theme Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockApplyThemeColor.mockReturnValue(true);
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Settings Dialog Theme Flow', () => {
    it('should apply theme changes immediately when user selects new color', async () => {
      const user = userEvent.setup();

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
          <ThemeStateDisplay />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('blue');
      });

      // Find and click a different color option
      const greenColorOption = screen.getByRole('button', { name: /green/i });
      await user.click(greenColorOption);

      // Theme should be applied immediately
      expect(mockApplyThemeColor).toHaveBeenCalledWith('green');
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(
        expect.objectContaining({
          color: 'green',
        })
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('green');
      });
    });

    it('should apply theme mode changes immediately', async () => {
      const user = userEvent.setup();

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
          <ThemeStateDisplay />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-mode')).toHaveTextContent('system');
      });

      // Find and click dark mode option
      const darkModeOption = screen.getByRole('radio', { name: /dark/i });
      await user.click(darkModeOption);

      // Theme mode should be applied immediately
      expect(mockSetTheme).toHaveBeenCalledWith('dark');
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'dark',
        })
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-mode')).toHaveTextContent('dark');
      });
    });

    it('should handle rapid theme changes without conflicts', async () => {
      const user = userEvent.setup();

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
          <ThemeStateDisplay />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('blue');
      });

      // Rapidly click different colors
      const greenOption = screen.getByRole('button', { name: /green/i });
      const purpleOption = screen.getByRole('button', { name: /purple/i });
      const redOption = screen.getByRole('button', { name: /red/i });

      await act(async () => {
        await user.click(greenOption);
        await user.click(purpleOption);
        await user.click(redOption);
      });

      // Should handle rapid changes gracefully
      expect(mockApplyThemeColor).toHaveBeenCalledWith('red');
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(
        expect.objectContaining({
          color: 'red',
        })
      );
    });
  });

  describe('Cross-Component Theme Consistency', () => {
    it('should maintain theme consistency across multiple components', async () => {
      const user = userEvent.setup();

      // Component that also uses theme context
      const AnotherThemeComponent = () => {
        const { useCustomTheme } = require('../../contexts/theme-context');
        const { themeColor, mounted } = useCustomTheme();

        if (!mounted) return null;

        return <div data-testid="another-component-color">{themeColor}</div>;
      };

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
          <ThemeStateDisplay />
          <AnotherThemeComponent />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('blue');
        expect(screen.getByTestId('another-component-color')).toHaveTextContent('blue');
      });

      // Change theme color
      const orangeOption = screen.getByRole('button', { name: /orange/i });
      await user.click(orangeOption);

      // Both components should reflect the change
      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('orange');
        expect(screen.getByTestId('another-component-color')).toHaveTextContent('orange');
      });
    });

    it('should sync theme state when preferences are loaded from storage', async () => {
      const storedPreferences = {
        mode: 'dark' as const,
        color: 'teal' as const,
        timestamp: Date.now(),
      };

      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(storedPreferences);

      render(
        <TestWrapper>
          <ThemeStateDisplay />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('teal');
        expect(screen.getByTestId('current-mode')).toHaveTextContent('dark');
      });

      // Theme should be applied on initialization
      expect(mockApplyThemeColor).toHaveBeenCalledWith('teal');
    });
  });

  describe('System Theme Detection', () => {
    it('should handle system theme preference changes', async () => {
      // Mock matchMedia for system theme detection
      const mockMatchMedia = jest.fn();
      window.matchMedia = mockMatchMedia;

      mockMatchMedia.mockReturnValue({
        matches: false, // light mode
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      });

      render(
        <TestWrapper>
          <ThemeStateDisplay />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-mode')).toHaveTextContent('system');
      });

      // Simulate system theme change to dark
      mockMatchMedia.mockReturnValue({
        matches: true, // dark mode
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      });

      // Trigger a re-render to simulate system theme change
      const { rerender } = render(
        <TestWrapper>
          <ThemeStateDisplay />
        </TestWrapper>
      );

      rerender(
        <TestWrapper>
          <ThemeStateDisplay />
        </TestWrapper>
      );

      // Should still show system mode (the mode doesn't change, just the resolved theme)
      expect(screen.getByTestId('current-mode')).toHaveTextContent('system');
    });
  });

  describe('Error Handling in Integration', () => {
    it('should handle theme application failures gracefully', async () => {
      const user = userEvent.setup();
      mockApplyThemeColor.mockReturnValue(false); // Simulate failure

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
          <ThemeStateDisplay />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('blue');
      });

      // Try to change color
      const greenOption = screen.getByRole('button', { name: /green/i });
      await user.click(greenOption);

      // Should fallback to current color when application fails
      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('blue');
      });

      expect(console.warn).toHaveBeenCalled();
    });

    it('should handle storage failures without breaking functionality', async () => {
      const user = userEvent.setup();
      (ThemePersistence.saveThemePreferences as jest.Mock).mockImplementation(() => {
        throw new Error('Storage quota exceeded');
      });

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
          <ThemeStateDisplay />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('blue');
      });

      // Change theme color
      const purpleOption = screen.getByRole('button', { name: /purple/i });
      await user.click(purpleOption);

      // Theme should still be applied even if storage fails
      expect(mockApplyThemeColor).toHaveBeenCalledWith('purple');
      await waitFor(() => {
        expect(screen.getByTestId('current-color')).toHaveTextContent('purple');
      });
    });

    it('should recover from critical errors with fallback theme', async () => {
      const { initializeTheme } = require('../../lib/theme-utils');
      initializeTheme.mockImplementation(() => {
        throw new Error('Critical initialization error');
      });

      render(
        <TestWrapper>
          <ThemeStateDisplay />
        </TestWrapper>
      );

      // Should show error state
      expect(screen.getByText('Theme System Error')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Reload Page/ })).toBeInTheDocument();
    });
  });

  describe('Accessibility in Theme Integration', () => {
    it('should maintain proper ARIA attributes during theme changes', async () => {
      const user = userEvent.setup();

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
        </TestWrapper>
      );

      // Check that color picker maintains proper ARIA attributes
      const colorPicker = screen.getByRole('group', { name: /theme colors/i });
      expect(colorPicker).toBeInTheDocument();

      // Check that color options have proper labels
      const blueOption = screen.getByRole('button', { name: /blue/i });
      expect(blueOption).toHaveAttribute('aria-pressed');

      // Change color and verify ARIA state updates
      const greenOption = screen.getByRole('button', { name: /green/i });
      await user.click(greenOption);

      await waitFor(() => {
        expect(greenOption).toHaveAttribute('aria-pressed', 'true');
        expect(blueOption).toHaveAttribute('aria-pressed', 'false');
      });
    });

    it('should announce theme changes to screen readers', async () => {
      const user = userEvent.setup();

      render(
        <TestWrapper>
          <SettingsDialog open={true} onOpenChange={() => {}} />
        </TestWrapper>
      );

      // Look for live region that announces changes
      const liveRegion = screen.getByRole('status', { hidden: true });
      expect(liveRegion).toBeInTheDocument();

      // Change theme and verify announcement
      const redOption = screen.getByRole('button', { name: /red/i });
      await user.click(redOption);

      await waitFor(() => {
        expect(liveRegion).toHaveTextContent(/theme.*red/i);
      });
    });
  });
});