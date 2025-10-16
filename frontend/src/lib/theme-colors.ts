/**
 * Theme Color System
 * 
 * This module defines the theme color system with TypeScript interfaces,
 * color configurations, and utility functions for theme color application.
 */

import { logContrastValidation } from './color-contrast';

// Core theme color types
export type ThemeColorId = 'indigo' | 'emerald' | 'violet' | 'rose' | 'cyan' | 'amber';
export type ThemeMode = 'light' | 'dark';

/**
 * Interface for theme color variants (light and dark)
 */
export interface ThemeColorVariants {
  light: {
    primary: string;
    primaryForeground: string;
    accent: string;
    accentForeground: string;
  };
  dark: {
    primary: string;
    primaryForeground: string;
    accent: string;
    accentForeground: string;
  };
}

/**
 * Interface for a complete theme color definition
 */
export interface ThemeColorDefinition {
  id: ThemeColorId;
  name: string;
  displayName: string;
  previewColor: string; // Color used for preview/selection UI
  variants: ThemeColorVariants;
}

/**
 * Interface for theme preferences stored in localStorage
 */
export interface ThemePreferences {
  mode: 'light' | 'dark' | 'system';
  color: ThemeColorId;
  timestamp: number;
}

/**
 * Interface for stored theme preferences with versioning
 */
export interface StoredThemePreferences {
  version: string;
  mode: 'light' | 'dark' | 'system';
  color: ThemeColorId;
  lastUpdated: string; // ISO timestamp
}

/**
 * Complete theme color configuration
 */
export const THEME_COLORS: Record<ThemeColorId, ThemeColorDefinition> = {
  indigo: {
    id: 'indigo',
    name: 'indigo',
    displayName: 'Indigo',
    previewColor: 'oklch(0.488 0.243 264.376)',
    variants: {
      light: {
        primary: 'oklch(0.488 0.243 264.376)',
        primaryForeground: 'oklch(0.985 0 0)',
        accent: 'oklch(0.488 0.243 264.376)',
        accentForeground: 'oklch(0.985 0 0)',
      },
      dark: {
        primary: 'oklch(0.488 0.243 264.376)',
        primaryForeground: 'oklch(0.985 0 0)',
        accent: 'oklch(0.269 0 0)',
        accentForeground: 'oklch(0.985 0 0)',
      },
    },
  },
  emerald: {
    id: 'emerald',
    name: 'emerald',
    displayName: 'Emerald',
    previewColor: 'oklch(0.65 0.2 142)',
    variants: {
      light: {
        primary: 'oklch(0.35 0.15 142)',
        primaryForeground: 'oklch(0.985 0 0)',
        accent: 'oklch(0.95 0.05 142)',
        accentForeground: 'oklch(0.35 0.15 142)',
      },
      dark: {
        primary: 'oklch(0.65 0.2 142)',
        primaryForeground: 'oklch(0.145 0 0)',
        accent: 'oklch(0.25 0.1 142)',
        accentForeground: 'oklch(0.985 0 0)',
      },
    },
  },
  violet: {
    id: 'violet',
    name: 'violet',
    displayName: 'Violet',
    previewColor: 'oklch(0.65 0.2 285)',
    variants: {
      light: {
        primary: 'oklch(0.35 0.15 285)',
        primaryForeground: 'oklch(0.985 0 0)',
        accent: 'oklch(0.95 0.05 285)',
        accentForeground: 'oklch(0.35 0.15 285)',
      },
      dark: {
        primary: 'oklch(0.65 0.2 285)',
        primaryForeground: 'oklch(0.145 0 0)',
        accent: 'oklch(0.25 0.1 285)',
        accentForeground: 'oklch(0.985 0 0)',
      },
    },
  },
  amber: {
    id: 'amber',
    name: 'amber',
    displayName: 'Amber',
    previewColor: 'oklch(0.7 0.22 45)',
    variants: {
      light: {
        primary: 'oklch(0.45 0.18 45)',
        primaryForeground: 'oklch(0.985 0 0)',
        accent: 'oklch(0.95 0.05 45)',
        accentForeground: 'oklch(0.45 0.18 45)',
      },
      dark: {
        primary: 'oklch(0.7 0.22 45)',
        primaryForeground: 'oklch(0.145 0 0)',
        accent: 'oklch(0.3 0.12 45)',
        accentForeground: 'oklch(0.985 0 0)',
      },
    },
  },
  rose: {
    id: 'rose',
    name: 'rose',
    displayName: 'Rose',
    previewColor: 'oklch(0.7 0.22 25)',
    variants: {
      light: {
        primary: 'oklch(0.45 0.2 25)',
        primaryForeground: 'oklch(0.985 0 0)',
        accent: 'oklch(0.95 0.05 25)',
        accentForeground: 'oklch(0.45 0.2 25)',
      },
      dark: {
        primary: 'oklch(0.7 0.22 25)',
        primaryForeground: 'oklch(0.145 0 0)',
        accent: 'oklch(0.3 0.12 25)',
        accentForeground: 'oklch(0.985 0 0)',
      },
    },
  },
  cyan: {
    id: 'cyan',
    name: 'cyan',
    displayName: 'Cyan',
    previewColor: 'oklch(0.6 0.18 180)',
    variants: {
      light: {
        primary: 'oklch(0.4 0.15 180)',
        primaryForeground: 'oklch(0.985 0 0)',
        accent: 'oklch(0.95 0.05 180)',
        accentForeground: 'oklch(0.4 0.15 180)',
      },
      dark: {
        primary: 'oklch(0.6 0.18 180)',
        primaryForeground: 'oklch(0.145 0 0)',
        accent: 'oklch(0.25 0.1 180)',
        accentForeground: 'oklch(0.985 0 0)',
      },
    },
  },
};

/**
 * Default theme configuration
 */
export const DEFAULT_THEME_COLOR: ThemeColorId = 'indigo';
export const DEFAULT_THEME_MODE: 'light' | 'dark' | 'system' = 'system';

/**
 * Get all available theme colors as an array
 */
export function getAvailableThemeColors(): ThemeColorDefinition[] {
  return Object.values(THEME_COLORS);
}

/**
 * Get a specific theme color definition by ID
 */
export function getThemeColorById(id: ThemeColorId): ThemeColorDefinition | undefined {
  return THEME_COLORS[id];
}

/**
 * Validate if a theme color ID is valid
 */
export function isValidThemeColorId(id: string): id is ThemeColorId {
  return id in THEME_COLORS;
}

/**
 * Get the CSS class name for a theme color
 */
export function getThemeColorClassName(colorId: ThemeColorId): string {
  return `theme-${colorId}`;
}

/**
 * Get theme color variants for a specific color and mode
 */
export function getThemeColorVariants(
  colorId: ThemeColorId,
  mode: ThemeMode
): ThemeColorVariants[ThemeMode] | undefined {
  const colorDef = getThemeColorById(colorId);
  return colorDef?.variants[mode];
}

/**
 * Generate CSS custom property names for a theme color
 */
export function getThemeColorCSSVariables(colorId: ThemeColorId, mode: ThemeMode) {
  return {
    primary: `--theme-${colorId}-${mode}`,
    primaryForeground: `--theme-${colorId}-${mode}-foreground`,
    accent: `--theme-${colorId}-${mode}-accent`,
    accentForeground: `--theme-${colorId}-${mode}-accent-foreground`,
  };
}

/**
 * Apply theme color to document root
 * This function updates the CSS custom properties to apply the selected theme color
 */
export function applyThemeColor(colorId: ThemeColorId): void {
  if (typeof document === 'undefined') {
    return; // Skip on server-side
  }

  const colorDef = getThemeColorById(colorId);
  if (!colorDef) {
    console.warn(`Invalid theme color ID: ${colorId}`);
    return;
  }

  try {
    // Add the theme class to the document element
    const documentElement = document.documentElement;
    
    // Remove existing theme classes
    const existingThemeClasses = Array.from(documentElement.classList).filter(
      className => className.startsWith('theme-')
    );
    existingThemeClasses.forEach(className => {
      documentElement.classList.remove(className);
    });

    // Add the new theme class
    documentElement.classList.add(getThemeColorClassName(colorId));

  } catch (error) {
    console.error('Failed to apply theme color:', error);
  }
}

/**
 * Get the current theme color from document classes
 */
export function getCurrentThemeColor(): ThemeColorId {
  if (typeof document === 'undefined') {
    return DEFAULT_THEME_COLOR;
  }

  const documentElement = document.documentElement;
  const themeClasses = Array.from(documentElement.classList).filter(
    className => className.startsWith('theme-')
  );

  for (const themeClass of themeClasses) {
    const colorId = themeClass.replace('theme-', '') as ThemeColorId;
    if (isValidThemeColorId(colorId)) {
      return colorId;
    }
  }

  return DEFAULT_THEME_COLOR;
}

/**
 * Create a theme color preview style object for React components
 */
export function createThemeColorPreviewStyle(colorId: ThemeColorId): React.CSSProperties {
  const colorDef = getThemeColorById(colorId);
  if (!colorDef) {
    return {};
  }

  return {
    backgroundColor: colorDef.previewColor,
  };
}

/**
 * Validate all theme colors for accessibility compliance
 * This should be called during development to ensure all colors meet WCAG standards
 */
export function validateThemeColorsAccessibility(): void {
  if (process.env.NODE_ENV === 'development') {
    logContrastValidation(THEME_COLORS);
  }
}

/**
 * Initialize theme color system with validation
 */
export function initializeThemeColorSystem(): void {
  // Validate accessibility in development
  validateThemeColorsAccessibility();
  
  // Apply default theme if none is set
  const currentColor = getCurrentThemeColor();
  if (!isValidThemeColorId(currentColor)) {
    applyThemeColor(DEFAULT_THEME_COLOR);
  }
}