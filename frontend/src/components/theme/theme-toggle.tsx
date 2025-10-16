"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCustomTheme } from "@/contexts/theme-context";

export function ThemeToggle() {
  const { themePreferences, updatePreferences, resolvedTheme } = useCustomTheme();
  
  const isDark = resolvedTheme === 'dark';
  
  const toggleTheme = () => {
    // If currently in system mode, switch to the opposite of current resolved theme
    // If in light/dark mode, toggle to the opposite
    if (themePreferences.mode === 'system') {
      updatePreferences({ mode: isDark ? 'light' : 'dark' });
    } else {
      updatePreferences({ mode: themePreferences.mode === 'light' ? 'dark' : 'light' });
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-8 w-8"
      onClick={toggleTheme}
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
    >
      {isDark ? (
        <Sun className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Moon className="h-4 w-4" aria-hidden="true" />
      )}
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}