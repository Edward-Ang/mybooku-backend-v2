/**
 * Theme Utils Test Suite
 * 
 * Tests for theme utility functions
 */

import {
  getThemeColorOptions,
  validateThemePreferences,
  isThemeColorSupported,
  getThemeColorDisplayInfo,
  createThemeColorCSSVariables,
} from '../theme-utils';
import { DEFAULT_THEME_COLOR, DEFAULT_THEME_MODE, type ThemeColorId } from '../theme-colors';

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Mock document methods
const mockClassList = {
  add: jest.fn(),
  remove: jest.fn(),
  contains: jest.fn(),
};

// Mock document if it doesn't exist or override its methods
if (typeof document !== 'undefined') {
  Object.defineProperty(document.documentElement, 'classList', {
    value: mockClassList,
    writable: true,
  });
} else {
  Object.defineProperty(global, 'document', {
    value: {
      documentElement: {
        classList: mockClassList,
      },
    },
    writable: true,
  });
}

describe('Theme Utils', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getThemeColorOptions', () => {
    it('should return array of theme color options', () => {
      const options = getThemeColorOptions();
      expect(Array.isArray(options)).toBe(true);
      expect(options.length).toBe(6);
      
      options.forEach(option => {
        expect(option).toHaveProperty('id');
        expect(option).toHaveProperty('name');
        expect(option).toHaveProperty('displayName');
        expect(option).toHaveProperty('previewColor');
      });
    });
  });

  describe('validateThemePreferences', () => {
    it('should return valid preferences for correct input', () => {
      const validPreferences = {
        mode: 'light',
        color: 'blue',
        timestamp: Date.now(),
      };

      const result = validateThemePreferences(validPreferences);
      expect(result).toEqual(validPreferences);
    });

    it('should return null for invalid mode', () => {
      const invalidPreferences = {
        mode: 'invalid',
        color: 'blue',
        timestamp: Date.now(),
      };

      const result = validateThemePreferences(invalidPreferences);
      expect(result).toBeNull();
    });

    it('should return null for invalid color', () => {
      const invalidPreferences = {
        mode: 'light',
        color: 'invalid',
        timestamp: Date.now(),
      };

      const result = validateThemePreferences(invalidPreferences);
      expect(result).toBeNull();
    });

    it('should return null for invalid timestamp', () => {
      const invalidPreferences = {
        mode: 'light',
        color: 'blue',
        timestamp: 'invalid',
      };

      const result = validateThemePreferences(invalidPreferences);
      expect(result).toBeNull();
    });

    it('should return null for null input', () => {
      const result = validateThemePreferences(null);
      expect(result).toBeNull();
    });
  });

  describe('isThemeColorSupported', () => {
    it('should return true for supported colors', () => {
      expect(isThemeColorSupported('blue')).toBe(true);
      expect(isThemeColorSupported('green')).toBe(true);
      expect(isThemeColorSupported('purple')).toBe(true);
    });

    it('should return false for unsupported colors', () => {
      expect(isThemeColorSupported('invalid')).toBe(false);
      expect(isThemeColorSupported('')).toBe(false);
    });
  });

  describe('getThemeColorDisplayInfo', () => {
    it('should return display info for valid color', () => {
      const info = getThemeColorDisplayInfo('blue');
      expect(info).toBeDefined();
      expect(info).toHaveProperty('id', 'blue');
      expect(info).toHaveProperty('displayName', 'Blue');
      expect(info).toHaveProperty('previewColor');
    });

    it('should return null for invalid color', () => {
      const info = getThemeColorDisplayInfo('invalid' as ThemeColorId);
      expect(info).toBeNull();
    });
  });

  describe('createThemeColorCSSVariables', () => {
    it('should return CSS variables for light mode', () => {
      const variables = createThemeColorCSSVariables('blue', 'light');
      expect(variables).toHaveProperty('--theme-primary');
      expect(variables).toHaveProperty('--theme-primary-foreground');
      expect(variables).toHaveProperty('--theme-accent');
      expect(variables).toHaveProperty('--theme-accent-foreground');
    });

    it('should return CSS variables for dark mode', () => {
      const variables = createThemeColorCSSVariables('blue', 'dark');
      expect(variables).toHaveProperty('--theme-primary');
      expect(variables).toHaveProperty('--theme-primary-foreground');
      expect(variables).toHaveProperty('--theme-accent');
      expect(variables).toHaveProperty('--theme-accent-foreground');
    });

    it('should return empty object for invalid color', () => {
      const variables = createThemeColorCSSVariables('invalid' as ThemeColorId, 'light');
      expect(variables).toEqual({});
    });
  });
});