/**
 * Color Contrast Tests
 * 
 * Tests for color contrast validation utilities
 */

import { 
  validateOklchContrast, 
  meetsContrastRequirement,
  validateThemeColorContrast,
  getContrastValidationSummary
} from '../color-contrast';
import { THEME_COLORS } from '../theme-colors';

describe('Color Contrast Utilities', () => {
  describe('meetsContrastRequirement', () => {
    it('should validate AA normal text requirements', () => {
      expect(meetsContrastRequirement(4.5, 'AA', 'normal')).toBe(true);
      expect(meetsContrastRequirement(4.4, 'AA', 'normal')).toBe(false);
    });

    it('should validate AA large text requirements', () => {
      expect(meetsContrastRequirement(3.0, 'AA', 'large')).toBe(true);
      expect(meetsContrastRequirement(2.9, 'AA', 'large')).toBe(false);
    });

    it('should validate AAA normal text requirements', () => {
      expect(meetsContrastRequirement(7.0, 'AAA', 'normal')).toBe(true);
      expect(meetsContrastRequirement(6.9, 'AAA', 'normal')).toBe(false);
    });

    it('should validate AAA large text requirements', () => {
      expect(meetsContrastRequirement(4.5, 'AAA', 'large')).toBe(true);
      expect(meetsContrastRequirement(4.4, 'AAA', 'large')).toBe(false);
    });
  });

  describe('validateOklchContrast', () => {
    it('should validate high contrast colors', () => {
      const result = validateOklchContrast(
        'oklch(0.145 0 0)', // dark
        'oklch(0.985 0 0)', // white
        'AA',
        'normal'
      );
      
      expect(result.passes).toBe(true);
      expect(result.ratio).toBeGreaterThan(4.5);
      expect(result.grade).toBe('AAA');
    });

    it('should validate low contrast colors', () => {
      const result = validateOklchContrast(
        'oklch(0.5 0 0)', // medium gray
        'oklch(0.6 0 0)', // slightly lighter gray
        'AA',
        'normal'
      );
      
      expect(result.passes).toBe(false);
      expect(result.ratio).toBeLessThan(4.5);
      expect(result.grade).toBe('Fail');
    });

    it('should handle invalid color strings gracefully', () => {
      const result = validateOklchContrast(
        'invalid-color',
        'oklch(0.985 0 0)',
        'AA',
        'normal'
      );
      
      expect(result.ratio).toBeCloseTo(1, 1);
      expect(result.passes).toBe(false);
      expect(['Error', 'Fail']).toContain(result.grade);
    });
  });

  describe('validateThemeColorContrast', () => {
    it('should validate all theme colors', () => {
      const results = validateThemeColorContrast(THEME_COLORS);
      
      // Should have results for all theme colors
      expect(Object.keys(results)).toEqual(Object.keys(THEME_COLORS));
      
      // Each color should have light and dark mode results
      Object.values(results).forEach((colorResult: any) => {
        expect(colorResult).toHaveProperty('light');
        expect(colorResult).toHaveProperty('dark');
        
        // Each mode should have contrast checks
        expect(colorResult.light).toHaveProperty('primaryOnBackground');
        expect(colorResult.light).toHaveProperty('primaryForegroundOnPrimary');
        expect(colorResult.dark).toHaveProperty('primaryOnBackground');
        expect(colorResult.dark).toHaveProperty('primaryForegroundOnPrimary');
      });
    });

    it('should return valid contrast ratios', () => {
      const results = validateThemeColorContrast(THEME_COLORS);
      
      Object.values(results).forEach((colorResult: any) => {
        ['light', 'dark'].forEach(mode => {
          Object.values(colorResult[mode]).forEach((check: any) => {
            expect(check).toHaveProperty('ratio');
            expect(check).toHaveProperty('passes');
            expect(check).toHaveProperty('grade');
            expect(typeof check.ratio).toBe('number');
            expect(typeof check.passes).toBe('boolean');
            expect(typeof check.grade).toBe('string');
          });
        });
      });
    });
  });

  describe('getContrastValidationSummary', () => {
    it('should provide accurate summary statistics', () => {
      const results = validateThemeColorContrast(THEME_COLORS);
      const summary = getContrastValidationSummary(results);
      
      expect(summary).toHaveProperty('totalChecks');
      expect(summary).toHaveProperty('passing');
      expect(summary).toHaveProperty('failing');
      expect(summary).toHaveProperty('colors');
      
      expect(typeof summary.totalChecks).toBe('number');
      expect(typeof summary.passing).toBe('number');
      expect(typeof summary.failing).toBe('number');
      expect(Array.isArray(summary.colors)).toBe(true);
      
      // Total should equal passing + failing
      expect(summary.totalChecks).toBe(summary.passing + summary.failing);
      
      // Should have results for all colors and modes
      expect(summary.colors.length).toBe(summary.totalChecks);
    });

    it('should categorize results correctly', () => {
      const results = validateThemeColorContrast(THEME_COLORS);
      const summary = getContrastValidationSummary(results);
      
      const passingCount = summary.colors.filter(item => item.result.passes).length;
      const failingCount = summary.colors.filter(item => !item.result.passes).length;
      
      expect(passingCount).toBe(summary.passing);
      expect(failingCount).toBe(summary.failing);
    });
  });
});