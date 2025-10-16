/**
 * Theme System Integration Test Suite
 * 
 * Tests for system theme detection and cross-component consistency
 */

import {
  initializeTheme,
  updateThemeColor,
  updateThemeMode,
  resetThemeToDefaults,
  getCurrentThemeState,
  syncThemeColorWithDOM,
  safeApplyThemeColor,
} from '../theme-utils';
import { ThemePersistence } from '../theme-persistence';
import { applyThemeColor, getCurrentThemeColor } from '../theme-colors';
import type { ThemePreferences } from '../theme-colors';

// Mock theme persistence
jest.mock('../theme-persistence', () => ({
  ThemePersistence: {
    loadThemePreferences: jest.fn(),
    saveThemePreferences: jest.fn(),
    clearThemePreferences: jest.fn(),
    loadColorScheme: jest.fn(),
  },
}));

// Mock theme colors
jest.mock('../theme-colors', () => ({
  ...jest.requireActual('../theme-colors'),
  applyThemeColor: jest.fn(),
  getCurrentThemeColor: jest.fn(() => 'blue'),
  initializeThemeColorSystem: jest.fn(),
}));

// Mock DOM methods
const mockClassList = {
  add: jest.fn(),
  remove: jest.fn(),
  contains: jest.fn(),
};

Object.defineProperty(document.documentElement, 'classList', {
  value: mockClassList,
  writable: true,
});

describe('Theme System Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    
    // Reset mocks to default behavior
    (applyThemeColor as jest.Mock).mockImplementation(() => {});
    (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(null);
    (ThemePersistence.saveThemePreferences as jest.Mock).mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('initializeTheme', () => {
    it('should initialize theme system with saved preferences', () => {
      const mockPreferences: ThemePreferences = {
        mode: 'dark',
        color: 'green',
        timestamp: Date.now(),
      };

      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(mockPreferences);

      const result = initializeTheme();

      expect(result).toEqual(mockPreferences);
      expect(applyThemeColor).toHaveBeenCalledWith('green');
    });

    it('should initialize with defaults when no saved preferences exist', () => {
      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(null);

      const result = initializeTheme();

      expect(result.mode).toBe('system');
      expect(result.color).toBe('blue');
      expect(result.timestamp).toBeGreaterThan(0);
      expect(applyThemeColor).toHaveBeenCalledWith('blue');
    });

    it('should handle initialization errors gracefully', () => {
      (ThemePersistence.loadThemePreferences as jest.Mock).mockImplementation(() => {
        throw new Error('Storage error');
      });

      const result = initializeTheme();

      expect(result.mode).toBe('system');
      expect(result.color).toBe('blue');
      expect(console.error).toHaveBeenCalled();
    });
  });

  describe('updateThemeColor', () => {
    const currentPreferences: ThemePreferences = {
      mode: 'light',
      color: 'blue',
      timestamp: Date.now() - 1000,
    };

    it('should update theme color and persist changes', () => {
      const result = updateThemeColor('purple', currentPreferences);

      expect(result.color).toBe('purple');
      expect(result.mode).toBe('light'); // Should preserve mode
      expect(result.timestamp).toBeGreaterThan(currentPreferences.timestamp);
      expect(applyThemeColor).toHaveBeenCalledWith('purple');
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(result);
    });

    it('should reject invalid color IDs', () => {
      const result = updateThemeColor('invalid' as any, currentPreferences);

      expect(result).toEqual(currentPreferences);
      expect(applyThemeColor).not.toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalledWith('Invalid theme color ID: invalid');
    });

    it('should handle theme application errors', () => {
      (applyThemeColor as jest.Mock).mockImplementation(() => {
        throw new Error('Theme application failed');
      });

      const result = updateThemeColor('red', currentPreferences);

      expect(result.color).toBe('red');
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalled();
    });
  });

  describe('updateThemeMode', () => {
    const currentPreferences: ThemePreferences = {
      mode: 'light',
      color: 'blue',
      timestamp: Date.now() - 1000,
    };

    it('should update theme mode and persist changes', () => {
      const result = updateThemeMode('dark', currentPreferences);

      expect(result.mode).toBe('dark');
      expect(result.color).toBe('blue'); // Should preserve color
      expect(result.timestamp).toBeGreaterThan(currentPreferences.timestamp);
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(result);
    });

    it('should handle all valid theme modes', () => {
      const modes: Array<'light' | 'dark' | 'system'> = ['light', 'dark', 'system'];

      modes.forEach(mode => {
        const result = updateThemeMode(mode, currentPreferences);
        expect(result.mode).toBe(mode);
      });
    });
  });

  describe('resetThemeToDefaults', () => {
    it('should reset theme to default values', () => {
      const result = resetThemeToDefaults();

      expect(result.mode).toBe('system');
      expect(result.color).toBe('blue');
      expect(result.timestamp).toBeGreaterThan(0);
      expect(applyThemeColor).toHaveBeenCalledWith('blue');
      expect(ThemePersistence.clearThemePreferences).toHaveBeenCalled();
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(result);
    });

    it('should handle reset errors gracefully', () => {
      (ThemePersistence.clearThemePreferences as jest.Mock).mockImplementation(() => {
        throw new Error('Clear failed');
      });

      const result = resetThemeToDefaults();

      expect(result.mode).toBe('system');
      expect(result.color).toBe('blue');
      // Should still attempt to save despite clear error
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalled();
    });
  });

  describe('getCurrentThemeState', () => {
    it('should return stored preferences when available', () => {
      const mockPreferences: ThemePreferences = {
        mode: 'dark',
        color: 'purple',
        timestamp: Date.now(),
      };

      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(mockPreferences);

      const result = getCurrentThemeState();

      expect(result).toEqual(mockPreferences);
    });

    it('should fallback to DOM and legacy storage when no preferences exist', () => {
      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(null);
      (ThemePersistence.loadColorScheme as jest.Mock).mockReturnValue('light');
      (getCurrentThemeColor as jest.Mock).mockReturnValue('green');

      const result = getCurrentThemeState();

      expect(result.mode).toBe('light');
      expect(result.color).toBe('green');
      expect(result.timestamp).toBeGreaterThan(0);
    });

    it('should use defaults when all sources fail', () => {
      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue(null);
      (ThemePersistence.loadColorScheme as jest.Mock).mockReturnValue(null);
      (getCurrentThemeColor as jest.Mock).mockReturnValue('blue');

      const result = getCurrentThemeState();

      expect(result.mode).toBe('system');
      expect(result.color).toBe('blue');
    });
  });

  describe('syncThemeColorWithDOM', () => {
    it('should sync preferences with DOM when they differ', () => {
      const preferences: ThemePreferences = {
        mode: 'light',
        color: 'blue',
        timestamp: Date.now() - 1000,
      };

      (getCurrentThemeColor as jest.Mock).mockReturnValue('red');

      const result = syncThemeColorWithDOM(preferences);

      expect(result.color).toBe('red');
      expect(result.timestamp).toBeGreaterThan(preferences.timestamp);
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledWith(result);
    });

    it('should return unchanged preferences when already in sync', () => {
      const preferences: ThemePreferences = {
        mode: 'light',
        color: 'blue',
        timestamp: Date.now(),
      };

      (getCurrentThemeColor as jest.Mock).mockReturnValue('blue');

      const result = syncThemeColorWithDOM(preferences);

      expect(result).toEqual(preferences);
      expect(ThemePersistence.saveThemePreferences).not.toHaveBeenCalled();
    });
  });

  describe('safeApplyThemeColor', () => {
    it('should apply valid theme colors successfully', () => {
      (applyThemeColor as jest.Mock).mockImplementation(() => {});

      const result = safeApplyThemeColor('green');

      expect(result).toBe(true);
      expect(applyThemeColor).toHaveBeenCalledWith('green');
    });

    it('should handle invalid color IDs gracefully', () => {
      const result = safeApplyThemeColor('invalid' as any);

      expect(result).toBe(false);
      expect(applyThemeColor).toHaveBeenCalledWith('blue'); // fallback
      expect(console.warn).toHaveBeenCalledWith(
        'Invalid theme color ID: invalid, falling back to default'
      );
    });

    it('should handle theme application errors', () => {
      (applyThemeColor as jest.Mock).mockImplementation(() => {
        throw new Error('Application failed');
      });

      const result = safeApplyThemeColor('purple');

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Failed to apply theme color:', expect.any(Error));
    });

    it('should handle fallback application errors', () => {
      (applyThemeColor as jest.Mock)
        .mockImplementationOnce(() => {
          throw new Error('Primary application failed');
        })
        .mockImplementationOnce(() => {
          throw new Error('Fallback application failed');
        });

      const result = safeApplyThemeColor('orange');

      expect(result).toBe(false);
      expect(console.error).toHaveBeenCalledWith('Failed to apply fallback theme color:', expect.any(Error));
    });
  });

  describe('System Theme Detection Integration', () => {
    it('should handle system preference changes', () => {
      // Mock matchMedia for system theme detection
      const mockMatchMedia = jest.fn();
      window.matchMedia = mockMatchMedia;

      const mockMediaQuery = {
        matches: false,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      };

      mockMatchMedia.mockReturnValue(mockMediaQuery);

      // Initialize with system mode
      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue({
        mode: 'system',
        color: 'blue',
        timestamp: Date.now(),
      });

      const result = initializeTheme();

      expect(result.mode).toBe('system');
      expect(window.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    });

    it('should detect dark system preference', () => {
      const mockMatchMedia = jest.fn();
      window.matchMedia = mockMatchMedia;

      mockMatchMedia.mockReturnValue({
        matches: true, // Dark mode
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      });

      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue({
        mode: 'system',
        color: 'blue',
        timestamp: Date.now(),
      });

      const result = initializeTheme();

      expect(result.mode).toBe('system');
      // The actual theme resolution is handled by next-themes
    });

    it('should handle matchMedia not being available', () => {
      const originalMatchMedia = window.matchMedia;
      // @ts-ignore
      delete window.matchMedia;

      (ThemePersistence.loadThemePreferences as jest.Mock).mockReturnValue({
        mode: 'system',
        color: 'blue',
        timestamp: Date.now(),
      });

      expect(() => initializeTheme()).not.toThrow();

      window.matchMedia = originalMatchMedia;
    });
  });

  describe('Cross-Component Consistency', () => {
    it('should maintain consistency across multiple theme operations', () => {
      const initialPreferences: ThemePreferences = {
        mode: 'light',
        color: 'blue',
        timestamp: Date.now() - 2000,
      };

      // Simulate multiple rapid updates
      let currentPrefs = updateThemeColor('green', initialPreferences);
      currentPrefs = updateThemeMode('dark', currentPrefs);
      currentPrefs = updateThemeColor('purple', currentPrefs);

      expect(currentPrefs.mode).toBe('dark');
      expect(currentPrefs.color).toBe('purple');
      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledTimes(3);
      expect(applyThemeColor).toHaveBeenCalledWith('purple');
    });

    it('should handle concurrent theme updates safely', () => {
      const preferences: ThemePreferences = {
        mode: 'light',
        color: 'blue',
        timestamp: Date.now(),
      };

      // Simulate concurrent updates
      const results = [
        updateThemeColor('red', preferences),
        updateThemeColor('green', preferences),
        updateThemeMode('dark', preferences),
      ];

      // All operations should complete without errors
      results.forEach(result => {
        expect(result).toBeDefined();
        expect(result.timestamp).toBeGreaterThan(preferences.timestamp);
      });

      expect(ThemePersistence.saveThemePreferences).toHaveBeenCalledTimes(3);
    });

    it('should maintain state consistency during error recovery', () => {
      const preferences: ThemePreferences = {
        mode: 'light',
        color: 'blue',
        timestamp: Date.now(),
      };

      // Simulate storage error
      (ThemePersistence.saveThemePreferences as jest.Mock).mockImplementationOnce(() => {
        throw new Error('Storage error');
      });

      const result = updateThemeColor('orange', preferences);

      // State should still be updated even if persistence fails
      expect(result.color).toBe('orange');
      expect(applyThemeColor).toHaveBeenCalledWith('orange');
    });
  });
});