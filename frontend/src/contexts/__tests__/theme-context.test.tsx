/**
 * Theme Context Test Suite
 * 
 * Tests for the custom theme context and provider
 */

import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'next-themes';
import { CustomThemeProvider, useCustomTheme } from '../theme-context';
import { ThemePersistence } from '@/lib/theme-persistence';
import { ThemePersistence } from '@/lib/theme-persistence';
import { ThemePersistence } from '@/lib/theme-persistence';
import { ThemePersistence } from '@/lib/theme-persistence';
import { ThemePersistence } from '@/lib/theme-persistence';
import { ThemePersistence } from '@/lib/theme-persistence';

// Mock next-themes
jest.mock('next-themes', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => <div data-testid="theme-provider">{children}</div>,
  useTheme: () => ({
    theme: 'system',
    setTheme: jest.fn(),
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
  safeApplyThemeColor: jest.fn(() => true),
}));

// Test component that uses the theme context
const TestComponent = () => {
  const {
    colorScheme,
    setColorScheme,
    resolvedTheme,
    mounted,
    themeColor,
    setThemeColor,
    themePreferences,
    updatePreferences,
    isUpdating,
  } = useCustomTheme();

  return (
    <div>
      <div data-testid="color-scheme">{colorScheme}</div>
      <div data-testid="resolved-theme">{resolvedTheme}</div>
      <div data-testid="mounted">{mounted.toString()}</div>
      <div data-testid="theme-color">{themeColor}</div>
      <div data-testid="theme-mode">{themePreferences.mode}</div>
      <div data-testid="is-updating">{isUpdating.toString()}</div>
      <button onClick={() => setColorScheme('dark')} data-testid="set-color-scheme">
        Set Dark
      </button>
      <button onClick={() => setThemeColor('green')} data-testid="set-theme-color">
        Set Green
      </button>
      <button onClick={() => updatePreferences({ mode: 'light', color: 'purple' })} data-testid="update-preferences">
        Update Preferences
      </button>
    </div>
  );
};

const renderWithProvider = (component: React.ReactNode) => {
  return render(
    <ThemeProvider>
      <CustomThemeProvider>
        {component}
      </CustomThemeProvider>
    </ThemeProvider>
  );
};

describe('CustomThemeProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset console.error mock
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should provide default theme values', async () => {
    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    expect(screen.getByTestId('color-scheme')).toHaveTextContent('system');
    expect(screen.getByTestId('theme-color')).toHaveTextContent('blue');
    expect(screen.getByTestId('theme-mode')).toHaveTextContent('system');
    expect(screen.getByTestId('is-updating')).toHaveTextContent('false');
  });

  it('should load saved preferences on initialization', async () => {
    const mockPreferences = {
      mode: 'dark' as const,
      color: 'green' as const,
      timestamp: Date.now(),
    };

    (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(mockPreferences);

    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    expect(screen.getByTestId('theme-color')).toHaveTextContent('green');
    expect(screen.getByTestId('theme-mode')).toHaveTextContent('dark');
  });

  it('should handle setColorScheme calls', async () => {
    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    act(() => {
      screen.getByTestId('set-color-scheme').click();
    });

    expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'dark',
      })
    );
  });

  it('should handle setThemeColor calls', async () => {
    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    act(() => {
      screen.getByTestId('set-theme-color').click();
    });

    expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        color: 'green',
      })
    );
  });

  it('should handle updatePreferences calls', async () => {
    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    act(() => {
      screen.getByTestId('update-preferences').click();
    });

    expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: 'light',
        color: 'purple',
      })
    );
  });

  it('should prevent concurrent updates', async () => {
    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    // Simulate rapid clicks
    act(() => {
      screen.getByTestId('set-theme-color').click();
      screen.getByTestId('set-theme-color').click();
      screen.getByTestId('set-theme-color').click();
    });

    // Should only call save once due to concurrent update prevention
    expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledTimes(1);
  });

  it('should handle storage errors gracefully', async () => {
    (ThemePersistence.saveThemePreferences as jest.Mock).mockImplementation(() => {
      throw new Error('Storage quota exceeded');
    });

    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    act(() => {
      screen.getByTestId('set-theme-color').click();
    });

    // Should not crash the app
    expect(screen.getByTestId('theme-color')).toBeInTheDocument();
  });

  it('should handle theme application errors', async () => {
    const { safeApplyThemeColor } = require('../../lib/theme-utils');
    safeApplyThemeColor.mockReturnValue(false);

    renderWithProvider(<TestComponent />);

    await waitFor(() => {
      expect(screen.getByTestId('mounted')).toHaveTextContent('true');
    });

    act(() => {
      screen.getByTestId('set-theme-color').click();
    });

    // Should fallback to current color when application fails
    expect(screen.getByTestId('theme-color')).toHaveTextContent('blue');
  });

  it('should show error state for critical initialization errors', () => {
    const { initializeTheme } = require('../../lib/theme-utils');
    initializeTheme.mockImplementation(() => {
      throw new Error('Critical theme initialization error');
    });

    renderWithProvider(<TestComponent />);

    expect(screen.getByText('Theme System Error')).toBeInTheDocument();
    expect(screen.getByText(/There was an error initializing the theme system/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reload Page/ })).toBeInTheDocument();
  });
});

describe('useCustomTheme hook', () => {
  it('should throw error when used outside provider', () => {
    const TestComponentWithoutProvider = () => {
      useCustomTheme();
      return <div>Test</div>;
    };

    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<TestComponentWithoutProvider />)).toThrow(
      'useCustomTheme must be used within a CustomThemeProvider'
    );

    consoleSpy.mockRestore();
  });
});