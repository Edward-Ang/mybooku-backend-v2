"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { ThemePersistence, type ColorScheme } from "@/lib/theme-persistence";
import { 
  type ThemeColorId, 
  type ThemePreferences,
  DEFAULT_THEME_COLOR,
  DEFAULT_THEME_MODE
} from "@/lib/theme-colors";
import { 
  initializeTheme,
  safeApplyThemeColor
} from "@/lib/theme-utils";
import { ThemeTransitions } from "@/lib/theme-transitions";

export interface ThemeContextType {
  // Legacy support
  colorScheme: ColorScheme;
  setColorScheme: (scheme: ColorScheme) => void;
  resolvedTheme: string | undefined;
  mounted: boolean;
  
  // New theme color system
  themeColor: ThemeColorId;
  setThemeColor: (color: ThemeColorId) => void;
  themePreferences: ThemePreferences;
  updatePreferences: (preferences: Partial<ThemePreferences>) => void;
  isUpdating: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function CustomThemeProvider({ children }: { children: React.ReactNode }) {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [themePreferences, setThemePreferences] = useState<ThemePreferences>({
    mode: DEFAULT_THEME_MODE,
    color: DEFAULT_THEME_COLOR,
    timestamp: Date.now(),
  });
  const [isUpdating, setIsUpdating] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    try {
      // Disable transitions during initialization
      ThemeTransitions.disableTransitions();
      
      setMounted(true);
      
      // Initialize theme system with error handling
      const initialPreferences = initializeTheme();
      setThemePreferences(initialPreferences);
      
      // Sync with next-themes if needed
      if (initialPreferences.mode !== theme) {
        setTheme(initialPreferences.mode);
      }
      
      // Ensure theme color is applied immediately for instant visual feedback
      // This is critical for immediate application on page load
      const applied = safeApplyThemeColor(initialPreferences.color);
      if (!applied) {
        console.warn('Failed to apply initial theme color, using default');
        // Fallback to default and update preferences
        const fallbackPreferences = { ...initialPreferences, color: DEFAULT_THEME_COLOR };
        setThemePreferences(fallbackPreferences);
        
        try {
          ThemePersistence.saveThemePreferences(fallbackPreferences);
        } catch (persistError) {
          console.error('Failed to save fallback theme preferences:', persistError);
          setHasError(true);
        }
      }
      
      // Reset error state if initialization succeeds
      setHasError(false);
      
      // Re-enable transitions after initialization
      setTimeout(() => {
        ThemeTransitions.enableTransitions();
        // Ensure overlay animations are preserved
        ThemeTransitions.preserveOverlayAnimations();
      }, 100);
    } catch (error) {
      console.error('Failed to initialize theme system:', error);
      setHasError(true);
      
      // Use absolute fallback
      setThemePreferences({
        mode: DEFAULT_THEME_MODE,
        color: DEFAULT_THEME_COLOR,
        timestamp: Date.now(),
      });
      
      // Re-enable transitions even on error
      ThemeTransitions.enableTransitions();
      // Ensure overlay animations are preserved
      ThemeTransitions.preserveOverlayAnimations();
    }
  }, [theme, setTheme]);

  // Set up system theme change listener
  useEffect(() => {
    const handleSystemThemeChange = (event: CustomEvent<{ isDark: boolean }>) => {
      // Only respond to system theme changes if user has selected system mode
      if (themePreferences.mode === 'system') {
        const newMode = event.detail.isDark ? 'dark' : 'light';
        setTheme(newMode);
      }
    };

    // Add system theme change listener
    window.addEventListener('system-theme-change', handleSystemThemeChange as EventListener);

    // Cleanup function
    return () => {
      window.removeEventListener('system-theme-change', handleSystemThemeChange as EventListener);
    };
  }, [themePreferences.mode, setTheme]);

  const setColorScheme = (scheme: ColorScheme) => {
    // Use updatePreferences for immediate application and persistence
    updatePreferences({ mode: scheme });
  };

  const setThemeColor = (color: ThemeColorId) => {
    // Use updatePreferences for immediate application and persistence
    updatePreferences({ color });
  };

  const updatePreferences = (partialPreferences: Partial<ThemePreferences>) => {
    // Prevent concurrent updates to avoid race conditions
    if (isUpdating) {
      console.warn('Theme update already in progress, skipping');
      return;
    }
    
    // Optimize theme switching with smooth transitions
    ThemeTransitions.optimizeThemeSwitch(() => {
      try {
        setIsUpdating(true);
        setHasError(false);
        
        const updatedPreferences: ThemePreferences = {
          ...themePreferences,
          ...partialPreferences,
          timestamp: Date.now(),
        };

        // Apply changes immediately in the correct order for instant visual feedback
        
        // 1. Apply theme color immediately if it changed (DOM update first)
        if (partialPreferences.color && partialPreferences.color !== themePreferences.color) {
          const applied = safeApplyThemeColor(partialPreferences.color);
          if (!applied) {
            console.warn('Failed to apply theme color, reverting to current color');
            updatedPreferences.color = themePreferences.color;
            setHasError(true);
          }
        }

        // 2. Update theme mode immediately if it changed (next-themes handles DOM)
        if (partialPreferences.mode && partialPreferences.mode !== themePreferences.mode) {
          try {
            setTheme(partialPreferences.mode);
          } catch (themeError) {
            console.error('Failed to set theme mode:', themeError);
            setHasError(true);
            updatedPreferences.mode = themePreferences.mode;
          }
        }

        // 3. Persist preferences immediately (background operation)
        try {
          ThemePersistence.saveThemePreferences(updatedPreferences);
        } catch (error) {
          console.warn('Failed to persist theme preferences:', error);
          setHasError(true);
          // Continue with state update even if persistence fails
        }
        
        // 4. Update state to trigger re-renders across all components (React update)
        setThemePreferences(updatedPreferences);
        
      } catch (error) {
        console.error('Critical error in updatePreferences:', error);
        setHasError(true);
        
        // Reset to safe defaults
        const safePreferences: ThemePreferences = {
          mode: DEFAULT_THEME_MODE,
          color: DEFAULT_THEME_COLOR,
          timestamp: Date.now(),
        };
        setThemePreferences(safePreferences);
        
        try {
          safeApplyThemeColor(DEFAULT_THEME_COLOR);
          setTheme(DEFAULT_THEME_MODE);
        } catch (fallbackError) {
          console.error('Failed to apply fallback theme:', fallbackError);
        }
      } finally {
        // Reset updating flag after a brief delay to allow for DOM updates
        setTimeout(() => setIsUpdating(false), 100);
      }
    });
  };

  const value: ThemeContextType = {
    // Legacy support
    colorScheme: (theme as ColorScheme) || "system",
    setColorScheme,
    resolvedTheme,
    mounted,
    
    // New theme color system
    themeColor: themePreferences.color,
    setThemeColor,
    themePreferences,
    updatePreferences,
    isUpdating,
  };

  // If there's a critical error, show error state
  if (hasError && !mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <h2 className="text-lg font-semibold text-destructive">Theme System Error</h2>
          <p className="text-sm text-muted-foreground">
            There was an error initializing the theme system. Using default theme.
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useCustomTheme() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useCustomTheme must be used within a CustomThemeProvider");
  }
  return context;
}