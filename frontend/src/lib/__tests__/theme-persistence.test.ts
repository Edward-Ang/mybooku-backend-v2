/**
 * Theme Persistence Test Suite
 * 
 * Tests for theme persistence utilities and localStorage operations
 */

import { ThemePersistence } from '../theme-persistence';
import type { ThemePreferences } from '../theme-colors';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
  length: 0,
  key: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

describe('ThemePersistence', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('isStorageAvailable', () => {
    it('should return true when localStorage is available', () => {
      expect(ThemePersistence.isStorageAvailable()).toBe(true);
    });

    it('should return false when localStorage throws error', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        throw new Error('localStorage not available');
      });

      expect(ThemePersistence.isStorageAvailable()).toBe(false);
    });

    it('should return false when localStorage is null', () => {
      const originalLocalStorage = window.localStorage;
      // @ts-ignore
      delete window.localStorage;

      expect(ThemePersistence.isStorageAvailable()).toBe(false);

      window.localStorage = originalLocalStorage;
    });
  });

  describe('saveColorScheme', () => {
    it('should save color scheme to localStorage', () => {
      ThemePersistence.saveColorScheme('dark');

      expect(localStorageMock.setItem).toHaveBeenCalledWith('color-scheme', 'dark');
    });

    it('should handle storage errors gracefully', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        throw new DOMException('QuotaExceededError');
      });

      expect(() => ThemePersistence.saveColorScheme('dark')).not.toThrow();
      expect(console.warn).toHaveBeenCalled();
    });

    it('should warn when localStorage is not available', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        throw new Error('localStorage not available');
      });

      ThemePersistence.saveColorScheme('dark');

      expect(console.warn).toHaveBeenCalledWith(
        'localStorage is not available, theme preferences will not persist'
      );
    });
  });

  describe('loadColorScheme', () => {
    it('should load valid color scheme from localStorage', () => {
      localStorageMock.getItem.mockReturnValue('dark');

      const result = ThemePersistence.loadColorScheme();

      expect(result).toBe('dark');
      expect(localStorageMock.getItem).toHaveBeenCalledWith('color-scheme');
    });

    it('should return null for invalid color scheme', () => {
      localStorageMock.getItem.mockReturnValue('invalid');

      const result = ThemePersistence.loadColorScheme();

      expect(result).toBeNull();
    });

    it('should return null when no color scheme is stored', () => {
      localStorageMock.getItem.mockReturnValue(null);

      const result = ThemePersistence.loadColorScheme();

      expect(result).toBeNull();
    });

    it('should handle storage errors gracefully', () => {
      localStorageMock.getItem.mockImplementationOnce(() => {
        throw new Error('Storage error');
      });

      const result = ThemePersistence.loadColorScheme();

      expect(result).toBeNull();
      expect(console.warn).toHaveBeenCalled();
    });
  });

  describe('saveThemePreferences', () => {
    const validPreferences: ThemePreferences = {
      mode: 'dark',
      color: 'blue',
      timestamp: Date.now(),
    };

    it('should save theme preferences to localStorage', () => {
      ThemePersistence.saveThemePreferences(validPreferences);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'theme-preferences',
        expect.stringContaining('"mode":"dark"')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'theme-preferences',
        expect.stringContaining('"color":"blue"')
      );
    });

    it('should save legacy color scheme for backward compatibility', () => {
      ThemePersistence.saveThemePreferences(validPreferences);

      expect(localStorageMock.setItem).toHaveBeenCalledWith('color-scheme', 'dark');
    });

    it('should handle invalid preferences by using defaults', () => {
      const invalidPreferences = {
        mode: 'invalid',
        color: '',
        timestamp: -1,
      } as any;

      ThemePersistence.saveThemePreferences(invalidPreferences);

      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'theme-preferences',
        expect.stringContaining('"mode":"system"')
      );
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'theme-preferences',
        expect.stringContaining('"color":"blue"')
      );
    });

    it('should handle storage quota exceeded error', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        const error = new DOMException('QuotaExceededError');
        error.name = 'QuotaExceededError';
        throw error;
      });

      expect(() => ThemePersistence.saveThemePreferences(validPreferences)).not.toThrow();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Failed to save theme preferences')
      );
    });

    it('should handle security error', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        const error = new DOMException('SecurityError');
        error.name = 'SecurityError';
        throw error;
      });

      expect(() => ThemePersistence.saveThemePreferences(validPreferences)).not.toThrow();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Failed to save theme preferences')
      );
    });
  });

  describe('loadThemePreferences', () => {
    it('should load valid theme preferences from localStorage', () => {
      const storedPreferences = {
        version: '1.0.0',
        mode: 'dark',
        color: 'blue',
        lastUpdated: new Date().toISOString(),
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(storedPreferences));

      const result = ThemePersistence.loadThemePreferences();

      expect(result).toEqual({
        mode: 'dark',
        color: 'blue',
        timestamp: expect.any(Number),
      });
    });

    it('should migrate legacy preferences when no new preferences exist', () => {
      localStorageMock.getItem
        .mockReturnValueOnce(null) // theme-preferences
        .mockReturnValueOnce('light'); // color-scheme

      const result = ThemePersistence.loadThemePreferences();

      expect(result).toEqual({
        mode: 'light',
        color: 'blue',
        timestamp: expect.any(Number),
      });

      // Should save migrated preferences
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        'theme-preferences',
        expect.stringContaining('"mode":"light"')
      );
    });

    it('should return null when no preferences exist', () => {
      localStorageMock.getItem.mockReturnValue(null);

      const result = ThemePersistence.loadThemePreferences();

      expect(result).toBeNull();
    });

    it('should handle corrupted JSON gracefully', () => {
      localStorageMock.getItem.mockReturnValue('invalid json');

      const result = ThemePersistence.loadThemePreferences();

      expect(result).toBeNull();
      expect(console.warn).toHaveBeenCalledWith(
        'Failed to parse stored theme preferences, clearing corrupted data:',
        expect.any(SyntaxError)
      );
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('theme-preferences');
    });

    it('should handle invalid stored preferences', () => {
      const invalidPreferences = {
        version: '1.0.0',
        mode: 'invalid',
        color: 'blue',
        lastUpdated: new Date().toISOString(),
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(invalidPreferences));

      const result = ThemePersistence.loadThemePreferences();

      expect(result).toBeNull();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Invalid theme preferences found')
      );
    });

    it('should handle invalid timestamp gracefully', () => {
      const preferencesWithInvalidTimestamp = {
        version: '1.0.0',
        mode: 'dark',
        color: 'blue',
        lastUpdated: 'invalid-date',
      };

      localStorageMock.getItem.mockReturnValue(JSON.stringify(preferencesWithInvalidTimestamp));

      const result = ThemePersistence.loadThemePreferences();

      expect(result).toEqual({
        mode: 'dark',
        color: 'blue',
        timestamp: expect.any(Number),
      });
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Invalid timestamp in theme preferences')
      );
    });
  });

  describe('clearThemePreferences', () => {
    it('should clear all theme-related items from localStorage', () => {
      ThemePersistence.clearThemePreferences();

      expect(localStorageMock.removeItem).toHaveBeenCalledWith('theme-preferences');
      expect(localStorageMock.removeItem).toHaveBeenCalledWith('color-scheme');
    });

    it('should handle storage errors gracefully', () => {
      localStorageMock.removeItem.mockImplementationOnce(() => {
        throw new Error('Storage error');
      });

      expect(() => ThemePersistence.clearThemePreferences()).not.toThrow();
      expect(console.warn).toHaveBeenCalled();
    });
  });

  describe('getStorageInfo', () => {
    it('should return storage availability info', () => {
      const info = ThemePersistence.getStorageInfo();

      expect(info).toHaveProperty('available');
      expect(typeof info.available).toBe('boolean');
    });

    it('should return usage info when storage is available', () => {
      const info = ThemePersistence.getStorageInfo();

      if (info.available) {
        expect(info).toHaveProperty('used');
        expect(typeof info.used).toBe('number');
      }
    });

    it('should handle storage errors in getStorageInfo', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        throw new Error('Storage error');
      });

      const info = ThemePersistence.getStorageInfo();

      expect(info.available).toBe(false);
    });
  });

  describe('error handling edge cases', () => {
    it('should handle DOMException with unknown name', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        const error = new DOMException('Unknown error');
        error.name = 'UnknownError';
        throw error;
      });

      expect(() => ThemePersistence.saveThemePreferences({
        mode: 'dark',
        color: 'blue',
        timestamp: Date.now(),
      })).not.toThrow();

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Failed to save theme preferences')
      );
    });

    it('should handle non-DOMException errors', () => {
      localStorageMock.setItem.mockImplementationOnce(() => {
        throw new TypeError('Type error');
      });

      expect(() => ThemePersistence.saveThemePreferences({
        mode: 'dark',
        color: 'blue',
        timestamp: Date.now(),
      })).not.toThrow();

      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining('Failed to save theme preferences')
      );
    });
  });
});