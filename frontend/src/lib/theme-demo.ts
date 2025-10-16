/**
 * Theme Demo Utilities
 * 
 * Utilities for demonstrating and testing theme functionality
 */

import { applyThemeColor, type ThemeColorId } from './theme-colors';
import { ThemePersistence } from './theme-persistence';

/**
 * Demo function to test immediate theme application
 */
export function demoThemeApplication() {
  console.log('🎨 Theme Application Demo');
  
  // Test immediate color application
  const colors: ThemeColorId[] = ['blue', 'green', 'purple', 'orange', 'red', 'teal'];
  
  colors.forEach((color, index) => {
    setTimeout(() => {
      console.log(`Applying ${color} theme...`);
      applyThemeColor(color);
      
      // Verify the theme was applied by checking document classes
      const hasThemeClass = document.documentElement.classList.contains(`theme-${color}`);
      console.log(`✅ Theme ${color} applied: ${hasThemeClass}`);
    }, index * 1000);
  });
}

/**
 * Test theme persistence
 */
export function testThemePersistence() {
  console.log('💾 Testing Theme Persistence');
  
  const testPreferences = {
    mode: 'dark' as const,
    color: 'green' as ThemeColorId,
    timestamp: Date.now(),
  };
  
  // Save preferences
  ThemePersistence.saveThemePreferences(testPreferences);
  console.log('Saved preferences:', testPreferences);
  
  // Load preferences
  const loadedPreferences = ThemePersistence.loadThemePreferences();
  console.log('Loaded preferences:', loadedPreferences);
  
  // Verify they match
  const matches = loadedPreferences && 
    loadedPreferences.mode === testPreferences.mode &&
    loadedPreferences.color === testPreferences.color;
  
  console.log(`✅ Persistence test: ${matches ? 'PASSED' : 'FAILED'}`);
  
  return matches;
}

/**
 * Verify all theme colors are working
 */
export function verifyAllThemeColors() {
  console.log('🔍 Verifying All Theme Colors');
  
  const colors: ThemeColorId[] = ['blue', 'green', 'purple', 'orange', 'red', 'teal'];
  const results: Record<string, boolean> = {};
  
  colors.forEach(color => {
    try {
      applyThemeColor(color);
      const hasClass = document.documentElement.classList.contains(`theme-${color}`);
      results[color] = hasClass;
      console.log(`${color}: ${hasClass ? '✅' : '❌'}`);
    } catch (error) {
      console.error(`Error applying ${color}:`, error);
      results[color] = false;
    }
  });
  
  const allWorking = Object.values(results).every(Boolean);
  console.log(`Overall result: ${allWorking ? '✅ ALL WORKING' : '❌ SOME FAILED'}`);
  
  return results;
}

// Make functions available globally for browser console testing
if (typeof window !== 'undefined') {
  (window as unknown as { themeDemo: unknown }).themeDemo = {
    demoThemeApplication,
    testThemePersistence,
    verifyAllThemeColors,
  };
}