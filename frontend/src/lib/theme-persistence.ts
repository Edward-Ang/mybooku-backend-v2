import type { ThemeColorId, ThemePreferences, StoredThemePreferences } from './theme-colors';

export type ColorScheme = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "color-scheme";
const THEME_PREFERENCES_KEY = "theme-preferences";
const THEME_PREFERENCES_VERSION = "1.0.0";

export class ThemePersistence {
  /**
   * Save the current color scheme to localStorage (legacy support)
   */
  static saveColorScheme(scheme: ColorScheme): void {
    if (!this.isStorageAvailable()) {
      console.warn("localStorage is not available, theme preferences will not persist");
      return;
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, scheme);
    } catch (error) {
      console.warn("Failed to save color scheme to localStorage:", error);
      this.handleStorageError(error);
    }
  }

  /**
   * Load the color scheme from localStorage (legacy support)
   */
  static loadColorScheme(): ColorScheme | null {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored && ["light", "dark", "system"].includes(stored)) {
        return stored as ColorScheme;
      }
      return null;
    } catch (error) {
      console.warn("Failed to load color scheme from localStorage:", error);
      return null;
    }
  }

  /**
   * Clear the stored color scheme from localStorage (legacy support)
   */
  static clearColorScheme(): void {
    try {
      localStorage.removeItem(THEME_STORAGE_KEY);
    } catch (error) {
      console.warn("Failed to clear color scheme from localStorage:", error);
    }
  }

  /**
   * Save complete theme preferences to localStorage
   */
  static saveThemePreferences(preferences: ThemePreferences): void {
    if (!this.isStorageAvailable()) {
      console.warn("localStorage is not available, theme preferences will not persist");
      return;
    }

    try {
      // Validate preferences before saving
      if (!this.validatePreferencesForSaving(preferences)) {
        console.warn("Invalid theme preferences provided, using defaults");
        preferences = this.getDefaultPreferences();
      }

      const storedPreferences: StoredThemePreferences = {
        version: THEME_PREFERENCES_VERSION,
        mode: preferences.mode,
        color: preferences.color,
        lastUpdated: new Date().toISOString(),
      };
      
      const serialized = JSON.stringify(storedPreferences);
      localStorage.setItem(THEME_PREFERENCES_KEY, serialized);
      
      // Also save color scheme for backward compatibility
      this.saveColorScheme(preferences.mode);
    } catch (error) {
      console.warn("Failed to save theme preferences to localStorage:", error);
      this.handleStorageError(error);
    }
  }

  /**
   * Load complete theme preferences from localStorage
   */
  static loadThemePreferences(): ThemePreferences | null {
    if (!this.isStorageAvailable()) {
      console.warn("localStorage is not available, using default theme preferences");
      return null;
    }

    try {
      const stored = localStorage.getItem(THEME_PREFERENCES_KEY);
      if (!stored) {
        // Try to migrate from legacy color scheme storage
        return this.migrateLegacyPreferences();
      }

      let parsed: StoredThemePreferences;
      try {
        parsed = JSON.parse(stored);
      } catch (parseError) {
        console.warn("Failed to parse stored theme preferences, clearing corrupted data:", parseError);
        this.clearThemePreferences();
        return null;
      }
      
      // Validate the stored preferences
      if (!this.validateStoredPreferences(parsed)) {
        console.warn("Invalid theme preferences found, clearing and falling back to defaults");
        this.clearThemePreferences();
        return null;
      }

      // Additional validation for timestamp
      const timestamp = new Date(parsed.lastUpdated).getTime();
      if (isNaN(timestamp)) {
        console.warn("Invalid timestamp in theme preferences, using current time");
        return {
          mode: parsed.mode,
          color: parsed.color,
          timestamp: Date.now(),
        };
      }

      return {
        mode: parsed.mode,
        color: parsed.color,
        timestamp,
      };
    } catch (error) {
      console.warn("Failed to load theme preferences from localStorage:", error);
      this.handleStorageError(error);
      return null;
    }
  }

  /**
   * Clear all theme preferences from localStorage
   */
  static clearThemePreferences(): void {
    try {
      localStorage.removeItem(THEME_PREFERENCES_KEY);
      localStorage.removeItem(THEME_STORAGE_KEY);
    } catch (error) {
      console.warn("Failed to clear theme preferences from localStorage:", error);
    }
  }

  /**
   * Migrate legacy color scheme preferences to new format
   */
  private static migrateLegacyPreferences(): ThemePreferences | null {
    const legacyScheme = this.loadColorScheme();
    if (legacyScheme) {
      console.info('Migrating legacy theme preferences to new format');
      
      const migratedPreferences: ThemePreferences = {
        mode: legacyScheme,
        color: 'blue', // Default to blue theme
        timestamp: Date.now(),
      };
      
      try {
        // Save the migrated preferences
        this.saveThemePreferences(migratedPreferences);
        
        // Clear legacy storage
        this.clearColorScheme();
        
        console.info('Legacy theme preferences migrated successfully');
        return migratedPreferences;
      } catch (error) {
        console.warn('Failed to migrate legacy theme preferences:', error);
        return null;
      }
    }
    return null;
  }

  /**
   * Validate stored theme preferences
   */
  private static validateStoredPreferences(preferences: unknown): preferences is StoredThemePreferences {
    return (
      preferences !== null &&
      typeof preferences === 'object' &&
      preferences !== undefined &&
      'version' in preferences &&
      typeof (preferences as Record<string, unknown>).version === 'string' &&
      'mode' in preferences &&
      ['light', 'dark', 'system'].includes((preferences as Record<string, unknown>).mode as string) &&
      'color' in preferences &&
      typeof (preferences as Record<string, unknown>).color === 'string' &&
      'lastUpdated' in preferences &&
      typeof (preferences as Record<string, unknown>).lastUpdated === 'string'
    );
  }

  /**
   * Check if localStorage is available
   */
  static isStorageAvailable(): boolean {
    try {
      const test = "__theme_storage_test__";
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Handle storage errors gracefully
   */
  private static handleStorageError(error: unknown): void {
    if (error instanceof DOMException) {
      switch (error.name) {
        case 'QuotaExceededError':
          console.warn("localStorage quota exceeded. Consider clearing old data.");
          break;
        case 'SecurityError':
          console.warn("localStorage access denied due to security settings.");
          break;
        default:
          console.warn("localStorage error:", error.message);
      }
    } else {
      console.warn("Unknown storage error:", error);
    }
  }

  /**
   * Validate preferences before saving
   */
  private static validatePreferencesForSaving(preferences: ThemePreferences): boolean {
    return (
      preferences &&
      typeof preferences === 'object' &&
      ['light', 'dark', 'system'].includes(preferences.mode) &&
      typeof preferences.color === 'string' &&
      preferences.color.length > 0 &&
      typeof preferences.timestamp === 'number' &&
      preferences.timestamp > 0
    );
  }

  /**
   * Get default theme preferences
   */
  private static getDefaultPreferences(): ThemePreferences {
    return {
      mode: 'system',
      color: 'blue',
      timestamp: Date.now(),
    };
  }

  /**
   * Get storage usage information for debugging
   */
  static getStorageInfo(): { available: boolean; used?: number; quota?: number } {
    if (!this.isStorageAvailable()) {
      return { available: false };
    }

    try {
      // Estimate storage usage
      let used = 0;
      for (let key in localStorage) {
        if (localStorage.hasOwnProperty(key)) {
          used += localStorage[key].length + key.length;
        }
      }

      return {
        available: true,
        used: used,
        quota: navigator.storage?.estimate ? undefined : 5 * 1024 * 1024, // 5MB typical quota
      };
    } catch (error) {
      return { available: true };
    }
  }
}