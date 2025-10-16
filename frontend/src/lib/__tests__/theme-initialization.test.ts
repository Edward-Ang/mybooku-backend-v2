/**
 * Theme Initialization Tests
 * 
 * Tests for theme system initialization, system detection, and migration
 */

import { 
  initializeTheme, 
  detectSystemTheme, 
  setupSystemThemeListener,
  validateAndMigratePreferences,
  getCachedSystemTheme,
  clearSystemThemeCache
} from '../theme-utils';
import { ThemePersistence } from '../theme-persistence';
import { DEFAULT_THEME_COLOR, DEFAULT_THEME_MODE } from '../theme-colors';

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};

// Mock window.matchMedia
const mockMatchMedia = jest.fn();

// Mock DOM
const mockDocumentElement = {
  classList: {
    add: jest.fn(),
    remove: jest.fn(),
    contains: jest.fn(),
  },
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

Object.defineProperty(window, 'matchMedia', {
  value: mockMatchMedia,
});

Object.defineProperty(document, 'documentElement', {
  value: mockDocumentElement,
});

// Mock ThemePersistence
jest.mock('../theme-persistence');
const mockThemePersistence = ThemePersistence as jest.Mocked<typeof ThemePersistence>;

describe('Theme Initialization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMatchMedia.mockReturnValue({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    });
  });

  describe('initializeTheme', () => {
    it('should initialize with default preferences when no saved preferences exist', () => {
      mockThemePersistence.loadThemePreferences.mockReturnValue(null);

      const preferences = initializeTheme();

      expect(preferences).toEqual({
        mode: DEFAULT_THEME_MODE,
        color: DEFAULT_THEME_COLOR,
        timestamp: expect.any(Number),
      });
    });

    it('should load and validate saved preferences', () => {
      const savedPreferences = {
        mode: 'dark' as const,
        color: 'green' as const,
        timestamp: Date.now(),
      };
      mockThemePersistence.loadThemePreferences.mockReturnValue(savedPreferences);

      const preferences = initializeTheme();

      expect(preferences).toEqual(savedPreferences);
    });

    it('should migrate invalid preferences', () => {
      const invalidPreferences = {
        mode: 'invalid' as any,
        color: 'blue' as const,
        timestamp: Date.now(),
      };
      mockThemePersistence.loadThemePreferences.mockReturnValue(invalidPreferences);

      const preferences = initializeTheme();

      expect(preferences.mode).toBe(DEFAULT_THEME_MODE);
      expect(mockThemePersistence.saveThemePreferences).toHaveBeenCalled();
    });

    it('should handle theme color application failure gracefully', () => {
      const savedPreferences = {
        mode: 'light' as const,
        color: 'invalid-color' as any,
        timestamp: Date.now(),
      };
      mockThemePersistence.loadThemePreferences.mockReturnValue(savedPreferences);

      const preferences = initializeTheme();

      expect(preferences.color).toBe(DEFAULT_THEME_COLOR);
    });
  });

  describe('detectSystemTheme', () => {
    it('should detect dark theme when system prefers dark', () => {
      mockMatchMedia.mockReturnValue({ matches: true });

      const theme = detectSystemTheme();

      expect(theme).toBe('dark');
      expect(mockMatchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    });

    it('should detect light theme when system prefers light', () => {
      mockMatchMedia.mockReturnValue({ matches: false });

      const theme = detectSystemTheme();

      expect(theme).toBe('light');
    });

    it('should fallback to light theme when matchMedia fails', () => {
      mockMatchMedia.mockImplementation(() => {
        throw new Error('matchMedia not supported');
      });

      const theme = detectSystemTheme();

      expect(theme).toBe('light');
    });

    it('should return light theme on server-side', () => {
      // Mock server-side environment
      const originalWindow = global.window;
      delete (global as any).window;

      const theme = detectSystemTheme();

      expect(theme).toBe('light');

      // Restore window
      global.window = originalWindow;
    });
  });

  describe('setupSystemThemeListener', () => {
    it('should set up media query listener', () => {
      const mockMediaQuery = {
        matches: false,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      };
      mockMatchMedia.mockReturnValue(mockMediaQuery);

      const cleanup = setupSystemThemeListener();

      expect(mockMatchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
      expect(mockMediaQuery.addEventListener).toHaveBeenCalledWith('change', expect.any(Function));

      // Test cleanup
      cleanup();
      expect(mockMediaQuery.removeEventListener).toHaveBeenCalledWith('change', expect.any(Function));
    });

    it('should dispatch custom event on system theme change', () => {
      const mockMediaQuery = {
        matches: false,
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      };
      mockMatchMedia.mockReturnValue(mockMediaQuery);

      const mockDispatchEvent = jest.fn();
      Object.defineProperty(window, 'dispatchEvent', {
        value: mockDispatchEvent,
      });

      setupSystemThemeListener();

      // Simulate media query change
      const changeHandler = mockMediaQuery.addEventListener.mock.calls[0][1];
      changeHandler({ matches: true });

      expect(mockDispatchEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'system-theme-change',
          detail: { isDark: true },
        })
      );
    });

    it('should handle errors gracefully', () => {
      mockMatchMedia.mockImplementation(() => {
        throw new Error('matchMedia error');
      });

      const cleanup = setupSystemThemeListener();

      expect(cleanup).toBeInstanceOf(Function);
      expect(() => cleanup()).not.toThrow();
    });
  });

  describe('validateAndMigratePreferences', () => {
    it('should return valid preferences unchanged', () => {
      const validPreferences = {
        mode: 'dark' as const,
        color: 'blue' as const,
        timestamp: Date.now(),
      };

      const result = validateAndMigratePreferences(validPreferences);

      expect(result).toEqual(validPreferences);
      expect(mockThemePersistence.saveThemePreferences).not.toHaveBeenCalled();
    });

    it('should migrate invalid theme mode', () => {
      const invalidPreferences = {
        mode: 'invalid' as any,
        color: 'blue' as const,
        timestamp: Date.now(),
      };

      const result = validateAndMigratePreferences(invalidPreferences);

      expect(result.mode).toBe(DEFAULT_THEME_MODE);
      expect(mockThemePersistence.saveThemePreferences).toHaveBeenCalled();
    });

    it('should migrate invalid theme color', () => {
      const invalidPreferences = {
        mode: 'light' as const,
        color: 'invalid-color' as any,
        timestamp: Date.now(),
      };

      const result = validateAndMigratePreferences(invalidPreferences);

      expect(result.color).toBe(DEFAULT_THEME_COLOR);
      expect(mockThemePersistence.saveThemePreferences).toHaveBeenCalled();
    });

    it('should fix invalid timestamp', () => {
      const invalidPreferences = {
        mode: 'light' as const,
        color: 'blue' as const,
        timestamp: 'invalid' as any,
      };

      const result = validateAndMigratePreferences(invalidPreferences);

      expect(typeof result.timestamp).toBe('number');
      expect(result.timestamp).toBeGreaterThan(0);
      expect(mockThemePersistence.saveThemePreferences).toHaveBeenCalled();
    });

    it('should handle save errors gracefully', () => {
      const invalidPreferences = {
        mode: 'invalid' as any,
        color: 'blue' as const,
        timestamp: Date.now(),
      };

      mockThemePersistence.saveThemePreferences.mockImplementation(() => {
        throw new Error('Save failed');
      });

      const result = validateAndMigratePreferences(invalidPreferences);

      expect(result.mode).toBe(DEFAULT_THEME_MODE);
      // Should not throw despite save error
    });
  });

  describe('getCachedSystemTheme', () => {
    beforeEach(() => {
      // Clear cache before each test
      jest.clearAllMocks();
      clearSystemThemeCache();
    });

    it('should cache system theme detection', () => {
      mockMatchMedia.mockReturnValue({ matches: true });

      const theme1 = getCachedSystemTheme();
      const theme2 = getCachedSystemTheme();

      expect(theme1).toBe('dark');
      expect(theme2).toBe('dark');
      expect(mockMatchMedia).toHaveBeenCalledTimes(1);
    });

    it('should refresh cache after expiration', (done) => {
      // First call
      mockMatchMedia.mockReturnValue({ matches: false });
      const theme1 = getCachedSystemTheme();
      expect(theme1).toBe('light');

      // Wait for cache to expire (1 second + buffer)
      setTimeout(() => {
        // Second call with different result
        mockMatchMedia.mockReturnValue({ matches: true });
        const theme2 = getCachedSystemTheme();
        
        expect(theme2).toBe('dark');
        expect(mockMatchMedia).toHaveBeenCalledTimes(2);
        done();
      }, 1100);
    });
  });
});