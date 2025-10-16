/**
 * Theme Colors Test Suite
 * 
 * Tests for theme color definitions and utilities
 */

import {
  THEME_COLORS,
  DEFAULT_THEME_COLOR,
  getAvailableThemeColors,
  getThemeColorById,
  isValidThemeColorId,
  getThemeColorClassName,
  getThemeColorVariants,
  createThemeColorPreviewStyle,
  type ThemeColorId,
} from '../theme-colors';

describe('Theme Colors', () => {
  describe('THEME_COLORS configuration', () => {
    it('should contain all expected theme colors', () => {
      const expectedColors: ThemeColorId[] = ['blue', 'green', 'purple', 'orange', 'red', 'teal'];
      const actualColors = Object.keys(THEME_COLORS) as ThemeColorId[];
      
      expect(actualColors).toEqual(expect.arrayContaining(expectedColors));
      expect(actualColors.length).toBe(expectedColors.length);
    });

    it('should have valid structure for each theme color', () => {
      Object.values(THEME_COLORS).forEach(color => {
        expect(color).toHaveProperty('id');
        expect(color).toHaveProperty('name');
        expect(color).toHaveProperty('displayName');
        expect(color).toHaveProperty('previewColor');
        expect(color).toHaveProperty('variants');
        
        expect(color.variants).toHaveProperty('light');
        expect(color.variants).toHaveProperty('dark');
        
        // Check light variants
        expect(color.variants.light).toHaveProperty('primary');
        expect(color.variants.light).toHaveProperty('primaryForeground');
        expect(color.variants.light).toHaveProperty('accent');
        expect(color.variants.light).toHaveProperty('accentForeground');
        
        // Check dark variants
        expect(color.variants.dark).toHaveProperty('primary');
        expect(color.variants.dark).toHaveProperty('primaryForeground');
        expect(color.variants.dark).toHaveProperty('accent');
        expect(color.variants.dark).toHaveProperty('accentForeground');
      });
    });
  });

  describe('getAvailableThemeColors', () => {
    it('should return all theme colors as an array', () => {
      const colors = getAvailableThemeColors();
      expect(Array.isArray(colors)).toBe(true);
      expect(colors.length).toBe(6);
      
      colors.forEach(color => {
        expect(color).toHaveProperty('id');
        expect(color).toHaveProperty('displayName');
      });
    });
  });

  describe('getThemeColorById', () => {
    it('should return correct theme color for valid ID', () => {
      const blueColor = getThemeColorById('blue');
      expect(blueColor).toBeDefined();
      expect(blueColor?.id).toBe('blue');
      expect(blueColor?.displayName).toBe('Blue');
    });

    it('should return undefined for invalid ID', () => {
      const invalidColor = getThemeColorById('invalid' as ThemeColorId);
      expect(invalidColor).toBeUndefined();
    });
  });

  describe('isValidThemeColorId', () => {
    it('should return true for valid theme color IDs', () => {
      expect(isValidThemeColorId('blue')).toBe(true);
      expect(isValidThemeColorId('green')).toBe(true);
      expect(isValidThemeColorId('purple')).toBe(true);
    });

    it('should return false for invalid theme color IDs', () => {
      expect(isValidThemeColorId('invalid')).toBe(false);
      expect(isValidThemeColorId('')).toBe(false);
      expect(isValidThemeColorId('BLUE')).toBe(false);
    });
  });

  describe('getThemeColorClassName', () => {
    it('should return correct CSS class name', () => {
      expect(getThemeColorClassName('blue')).toBe('theme-blue');
      expect(getThemeColorClassName('green')).toBe('theme-green');
    });
  });

  describe('getThemeColorVariants', () => {
    it('should return correct variants for light mode', () => {
      const variants = getThemeColorVariants('blue', 'light');
      expect(variants).toBeDefined();
      expect(variants).toHaveProperty('primary');
      expect(variants).toHaveProperty('primaryForeground');
    });

    it('should return correct variants for dark mode', () => {
      const variants = getThemeColorVariants('blue', 'dark');
      expect(variants).toBeDefined();
      expect(variants).toHaveProperty('primary');
      expect(variants).toHaveProperty('primaryForeground');
    });

    it('should return undefined for invalid color ID', () => {
      const variants = getThemeColorVariants('invalid' as ThemeColorId, 'light');
      expect(variants).toBeUndefined();
    });
  });

  describe('createThemeColorPreviewStyle', () => {
    it('should return style object with backgroundColor', () => {
      const style = createThemeColorPreviewStyle('blue');
      expect(style).toHaveProperty('backgroundColor');
      expect(typeof style.backgroundColor).toBe('string');
    });

    it('should return empty object for invalid color ID', () => {
      const style = createThemeColorPreviewStyle('invalid' as ThemeColorId);
      expect(style).toEqual({});
    });
  });

  describe('DEFAULT_THEME_COLOR', () => {
    it('should be a valid theme color ID', () => {
      expect(isValidThemeColorId(DEFAULT_THEME_COLOR)).toBe(true);
    });

    it('should be blue', () => {
      expect(DEFAULT_THEME_COLOR).toBe('blue');
    });
  });
});