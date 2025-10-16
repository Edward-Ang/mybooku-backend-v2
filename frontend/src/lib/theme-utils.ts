/**
 * Theme Utilities
 * 
 * Utility functions for theme color application, validation, and management.
 * Includes performance optimizations for smooth theme transitions.
 */

import { 
  type ThemeColorId, 
  type ThemePreferences,
  THEME_COLORS,
  DEFAULT_THEME_COLOR,
  DEFAULT_THEME_MODE,
  applyThemeColor,
  getCurrentThemeColor,
  isValidThemeColorId,
  getThemeColorById,
  initializeThemeColorSystem
} from './theme-colors';
import { ThemePersistence } from './theme-persistence';

/**
 * Initialize theme system on application startup
 * Handles theme preference loading, system detection, and migration
 */
export function initializeTheme(): ThemePreferences {
  // Initialize theme color system with validation
  initializeThemeColorSystem();
  
  // Load saved preferences or use defaults
  let savedPreferences = ThemePersistence.loadThemePreferences();
  
  // Validate and migrate preferences if needed
  if (savedPreferences) {
    savedPreferences = validateAndMigratePreferences(savedPreferences);
  }
  
  const preferences: ThemePreferences = savedPreferences || {
    mode: DEFAULT_THEME_MODE,
    color: DEFAULT_THEME_COLOR,
    timestamp: Date.now(),
  };

  // Apply the theme color immediately with error handling
  const applied = safeApplyThemeColor(preferences.color);
  if (!applied) {
    // Fallback to default color if application failed
    preferences.color = DEFAULT_THEME_COLOR;
    safeApplyThemeColor(DEFAULT_THEME_COLOR);
  }

  // Set up system theme change listener if using system mode
  if (preferences.mode === 'system') {
    setupSystemThemeListener();
  }

  return preferences;
}

/**
 * Update theme color and persist the change
 */
export function updateThemeColor(
  colorId: ThemeColorId,
  currentPreferences: ThemePreferences
): ThemePreferences {
  // Validate the color ID
  if (!isValidThemeColorId(colorId)) {
    console.warn(`Invalid theme color ID: ${colorId}`);
    return currentPreferences;
  }

  // Create updated preferences
  const updatedPreferences: ThemePreferences = {
    ...currentPreferences,
    color: colorId,
    timestamp: Date.now(),
  };

  // Apply the theme color immediately
  applyThemeColor(colorId);

  // Persist the preferences
  ThemePersistence.saveThemePreferences(updatedPreferences);

  return updatedPreferences;
}

/**
 * Update theme mode and persist the change
 */
export function updateThemeMode(
  mode: 'light' | 'dark' | 'system',
  currentPreferences: ThemePreferences
): ThemePreferences {
  // Create updated preferences
  const updatedPreferences: ThemePreferences = {
    ...currentPreferences,
    mode,
    timestamp: Date.now(),
  };

  // Persist the preferences
  ThemePersistence.saveThemePreferences(updatedPreferences);

  return updatedPreferences;
}

/**
 * Get theme color options for UI display
 */
export function getThemeColorOptions() {
  return Object.values(THEME_COLORS).map(color => ({
    id: color.id,
    name: color.name,
    displayName: color.displayName,
    previewColor: color.previewColor,
  }));
}

/**
 * Validate and sanitize theme preferences
 */
export function validateThemePreferences(preferences: unknown): ThemePreferences | null {
  if (!preferences || typeof preferences !== 'object') {
    return null;
  }

  const prefs = preferences as Record<string, unknown>;

  // Validate mode
  const validModes = ['light', 'dark', 'system'];
  if (!validModes.includes(prefs.mode as string)) {
    return null;
  }

  // Validate color
  if (!isValidThemeColorId(prefs.color as string)) {
    return null;
  }

  // Validate timestamp
  if (typeof prefs.timestamp !== 'number' || prefs.timestamp <= 0) {
    return null;
  }

  return {
    mode: prefs.mode as 'light' | 'dark' | 'system',
    color: prefs.color as ThemeColorId,
    timestamp: prefs.timestamp as number,
  };
}

/**
 * Reset theme to defaults
 */
export function resetThemeToDefaults(): ThemePreferences {
  const defaultPreferences: ThemePreferences = {
    mode: DEFAULT_THEME_MODE,
    color: DEFAULT_THEME_COLOR,
    timestamp: Date.now(),
  };

  // Apply default theme color
  applyThemeColor(DEFAULT_THEME_COLOR);

  // Clear stored preferences
  ThemePersistence.clearThemePreferences();

  // Save default preferences
  ThemePersistence.saveThemePreferences(defaultPreferences);

  return defaultPreferences;
}

/**
 * Get current theme state from DOM and storage
 */
export function getCurrentThemeState(): ThemePreferences {
  // Try to load from storage first
  const storedPreferences = ThemePersistence.loadThemePreferences();
  if (storedPreferences) {
    return storedPreferences;
  }

  // Fallback to reading from DOM and defaults
  const currentColor = getCurrentThemeColor();
  const legacyScheme = ThemePersistence.loadColorScheme();

  return {
    mode: legacyScheme || DEFAULT_THEME_MODE,
    color: currentColor,
    timestamp: Date.now(),
  };
}

/**
 * Sync theme color with DOM state
 * Useful for ensuring consistency after external changes
 */
export function syncThemeColorWithDOM(preferences: ThemePreferences): ThemePreferences {
  const domColor = getCurrentThemeColor();
  
  if (domColor !== preferences.color) {
    // DOM and preferences are out of sync, update preferences to match DOM
    const syncedPreferences: ThemePreferences = {
      ...preferences,
      color: domColor,
      timestamp: Date.now(),
    };

    ThemePersistence.saveThemePreferences(syncedPreferences);
    return syncedPreferences;
  }

  return preferences;
}

/**
 * Check if theme color is supported
 */
export function isThemeColorSupported(colorId: string): boolean {
  return isValidThemeColorId(colorId);
}

/**
 * Get theme color display information
 */
export function getThemeColorDisplayInfo(colorId: ThemeColorId) {
  const colorDef = getThemeColorById(colorId);
  if (!colorDef) {
    return null;
  }

  return {
    id: colorDef.id,
    name: colorDef.name,
    displayName: colorDef.displayName,
    previewColor: colorDef.previewColor,
  };
}

/**
 * Handle theme color application errors gracefully
 */
export function safeApplyThemeColor(colorId: ThemeColorId): boolean {
  try {
    if (!isValidThemeColorId(colorId)) {
      console.warn(`Invalid theme color ID: ${colorId}, falling back to default`);
      applyThemeColor(DEFAULT_THEME_COLOR);
      return false;
    }

    applyThemeColor(colorId);
    return true;
  } catch (error) {
    console.error('Failed to apply theme color:', error);
    
    // Fallback to default theme
    try {
      applyThemeColor(DEFAULT_THEME_COLOR);
    } catch (fallbackError) {
      console.error('Failed to apply fallback theme color:', fallbackError);
    }
    
    return false;
  }
}

/**
 * Create theme color CSS variables for inline styles
 */
export function createThemeColorCSSVariables(colorId: ThemeColorId, mode: 'light' | 'dark') {
  const colorDef = getThemeColorById(colorId);
  if (!colorDef) {
    return {};
  }

  const variants = colorDef.variants[mode];
  return {
    '--theme-primary': variants.primary,
    '--theme-primary-foreground': variants.primaryForeground,
    '--theme-accent': variants.accent,
    '--theme-accent-foreground': variants.accentForeground,
  } as React.CSSProperties;
}

/**
 * Detect system theme preference
 */
export function detectSystemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') {
    return 'light'; // Default for SSR
  }

  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch (error) {
    console.warn('Failed to detect system theme preference:', error);
    return 'light';
  }
}

/**
 * Set up system theme change listener
 */
export function setupSystemThemeListener(): () => void {
  if (typeof window === 'undefined') {
    return () => {}; // No-op for SSR
  }

  try {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      // Dispatch custom event for system theme change
      const event = new CustomEvent('system-theme-change', {
        detail: { isDark: e.matches }
      });
      window.dispatchEvent(event);
    };

    // Add listener
    mediaQuery.addEventListener('change', handleSystemThemeChange);

    // Return cleanup function
    return () => {
      mediaQuery.removeEventListener('change', handleSystemThemeChange);
    };
  } catch (error) {
    console.warn('Failed to set up system theme listener:', error);
    return () => {};
  }
}

/**
 * Validate and migrate theme preferences
 */
export function validateAndMigratePreferences(preferences: ThemePreferences): ThemePreferences {
  let migratedPreferences = { ...preferences };
  let needsMigration = false;

  // Validate theme mode
  const validModes = ['light', 'dark', 'system'] as const;
  if (!validModes.includes(migratedPreferences.mode as any)) {
    console.warn(`Invalid theme mode: ${migratedPreferences.mode}, falling back to system`);
    migratedPreferences.mode = DEFAULT_THEME_MODE;
    needsMigration = true;
  }

  // Validate theme color
  if (!isValidThemeColorId(migratedPreferences.color)) {
    console.warn(`Invalid theme color: ${migratedPreferences.color}, falling back to default`);
    migratedPreferences.color = DEFAULT_THEME_COLOR;
    needsMigration = true;
  }

  // Validate timestamp
  if (!migratedPreferences.timestamp || typeof migratedPreferences.timestamp !== 'number') {
    migratedPreferences.timestamp = Date.now();
    needsMigration = true;
  }

  // Save migrated preferences if changes were made
  if (needsMigration) {
    migratedPreferences.timestamp = Date.now();
    try {
      ThemePersistence.saveThemePreferences(migratedPreferences);
      console.info('Theme preferences migrated successfully');
    } catch (error) {
      console.warn('Failed to save migrated theme preferences:', error);
    }
  }

  return migratedPreferences;
}

/**
 * Get system theme preference with caching
 */
let systemThemeCache: { theme: 'light' | 'dark'; timestamp: number } | null = null;
const SYSTEM_THEME_CACHE_DURATION = 1000; // 1 second cache

export function getCachedSystemTheme(): 'light' | 'dark' {
  const now = Date.now();
  
  if (systemThemeCache && (now - systemThemeCache.timestamp) < SYSTEM_THEME_CACHE_DURATION) {
    return systemThemeCache.theme;
  }

  const theme = detectSystemTheme();
  systemThemeCache = { theme, timestamp: now };
  
  return theme;
}

/**
 * Clear system theme cache (for testing)
 */
export function clearSystemThemeCache(): void {
  systemThemeCache = null;
}