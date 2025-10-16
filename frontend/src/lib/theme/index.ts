/**
 * Theme System - Main Export
 * 
 * This module provides a centralized export for all theme-related functionality.
 */

// Core types and interfaces
export type {
  ThemeColorId,
  ThemeMode,
  ThemeColorVariants,
  ThemeColorDefinition,
  ThemePreferences,
  StoredThemePreferences,
} from '../theme-colors';

// Theme color definitions and constants
export {
  THEME_COLORS,
  DEFAULT_THEME_COLOR,
  DEFAULT_THEME_MODE,
  getAvailableThemeColors,
  getThemeColorById,
  isValidThemeColorId,
  getThemeColorClassName,
  getThemeColorVariants,
  getThemeColorCSSVariables,
  applyThemeColor,
  getCurrentThemeColor,
  createThemeColorPreviewStyle,
} from '../theme-colors';

// Theme persistence utilities
export {
  ThemePersistence,
  type ColorScheme,
} from '../theme-persistence';

// Theme utility functions
export {
  initializeTheme,
  updateThemeColor,
  updateThemeMode,
  getThemeColorOptions,
  validateThemePreferences,
  resetThemeToDefaults,
  getCurrentThemeState,
  syncThemeColorWithDOM,
  isThemeColorSupported,
  getThemeColorDisplayInfo,
  safeApplyThemeColor,
  createThemeColorCSSVariables,
} from '../theme-utils';

// Theme context
export {
  CustomThemeProvider,
  useCustomTheme,
  type ThemeContextType,
} from '../../contexts/theme-context';