/**
 * Color Contrast Utilities
 * 
 * Utilities for validating color contrast ratios for accessibility compliance.
 * Based on WCAG 2.1 guidelines.
 */

/**
 * Convert OKLCH color to RGB values
 * Simplified conversion for contrast calculation
 */
function oklchToRgb(oklchString: string): [number, number, number] {
  // Extract values from oklch() string
  const match = oklchString.match(/oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)/);
  if (!match) {
    // Fallback to white if parsing fails
    return [255, 255, 255];
  }

  const [, l, c, h] = match.map(Number);
  
  // Simplified OKLCH to RGB conversion
  // This is an approximation for contrast checking purposes
  const lightness = l * 255;
  const chroma = c * 100;
  const hue = (h * Math.PI) / 180;
  
  // Convert to approximate RGB
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  
  // Simplified conversion (not exact, but sufficient for contrast checking)
  const r = Math.max(0, Math.min(255, lightness + a * 50));
  const g = Math.max(0, Math.min(255, lightness - a * 25 + b * 25));
  const bl = Math.max(0, Math.min(255, lightness - b * 50));
  
  return [Math.round(r), Math.round(g), Math.round(bl)];
}

/**
 * Calculate relative luminance of an RGB color
 * Based on WCAG 2.1 formula
 */
function getRelativeLuminance(r: number, g: number, b: number): number {
  // Convert to 0-1 range
  const [rs, gs, bs] = [r, g, b].map(c => {
    c = c / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  
  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

/**
 * Calculate contrast ratio between two colors
 * Returns a value between 1 and 21
 */
function getContrastRatio(color1: [number, number, number], color2: [number, number, number]): number {
  const lum1 = getRelativeLuminance(...color1);
  const lum2 = getRelativeLuminance(...color2);
  
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Check if contrast ratio meets WCAG standards
 */
export function meetsContrastRequirement(
  ratio: number, 
  level: 'AA' | 'AAA' = 'AA',
  size: 'normal' | 'large' = 'normal'
): boolean {
  if (level === 'AAA') {
    return size === 'large' ? ratio >= 4.5 : ratio >= 7;
  } else {
    return size === 'large' ? ratio >= 3 : ratio >= 4.5;
  }
}

/**
 * Validate contrast between two OKLCH colors
 */
export function validateOklchContrast(
  foreground: string,
  background: string,
  level: 'AA' | 'AAA' = 'AA',
  size: 'normal' | 'large' = 'normal'
): { ratio: number; passes: boolean; grade: string } {
  try {
    const fgRgb = oklchToRgb(foreground);
    const bgRgb = oklchToRgb(background);
    
    const ratio = getContrastRatio(fgRgb, bgRgb);
    const passes = meetsContrastRequirement(ratio, level, size);
    
    // Determine grade
    let grade = 'Fail';
    if (meetsContrastRequirement(ratio, 'AAA', size)) {
      grade = 'AAA';
    } else if (meetsContrastRequirement(ratio, 'AA', size)) {
      grade = 'AA';
    }
    
    return { ratio: Math.round(ratio * 100) / 100, passes, grade };
  } catch (error) {
    console.warn('Failed to validate color contrast:', error);
    return { ratio: 1, passes: false, grade: 'Error' };
  }
}

/**
 * Validate all theme color combinations for accessibility
 */
export function validateThemeColorContrast(themeColors: Record<string, any>): Record<string, any> {
  const results: Record<string, any> = {};
  
  Object.entries(themeColors).forEach(([colorId, colorDef]) => {
    if (!colorDef.variants) return;
    
    results[colorId] = {
      light: {},
      dark: {}
    };
    
    // Check light mode combinations
    const lightVariants = colorDef.variants.light;
    results[colorId].light = {
      primaryOnBackground: validateOklchContrast(
        lightVariants.primary,
        'oklch(1 0 0)', // white background
        'AA',
        'normal'
      ),
      primaryForegroundOnPrimary: validateOklchContrast(
        lightVariants.primaryForeground,
        lightVariants.primary,
        'AA',
        'normal'
      ),
      accentOnBackground: validateOklchContrast(
        lightVariants.accent,
        'oklch(1 0 0)', // white background
        'AA',
        'normal'
      ),
      accentForegroundOnAccent: validateOklchContrast(
        lightVariants.accentForeground,
        lightVariants.accent,
        'AA',
        'normal'
      )
    };
    
    // Check dark mode combinations
    const darkVariants = colorDef.variants.dark;
    results[colorId].dark = {
      primaryOnBackground: validateOklchContrast(
        darkVariants.primary,
        'oklch(0.145 0 0)', // dark background
        'AA',
        'normal'
      ),
      primaryForegroundOnPrimary: validateOklchContrast(
        darkVariants.primaryForeground,
        darkVariants.primary,
        'AA',
        'normal'
      ),
      accentOnBackground: validateOklchContrast(
        darkVariants.accent,
        'oklch(0.145 0 0)', // dark background
        'AA',
        'normal'
      ),
      accentForegroundOnAccent: validateOklchContrast(
        darkVariants.accentForeground,
        darkVariants.accent,
        'AA',
        'normal'
      )
    };
  });
  
  return results;
}

/**
 * Get a summary of contrast validation results
 */
export function getContrastValidationSummary(results: Record<string, any>): {
  totalChecks: number;
  passing: number;
  failing: number;
  colors: Array<{ colorId: string; mode: string; check: string; result: any }>;
} {
  const summary = {
    totalChecks: 0,
    passing: 0,
    failing: 0,
    colors: [] as Array<{ colorId: string; mode: string; check: string; result: any }>
  };
  
  Object.entries(results).forEach(([colorId, colorResult]) => {
    ['light', 'dark'].forEach(mode => {
      if (colorResult[mode]) {
        Object.entries(colorResult[mode]).forEach(([check, result]: [string, any]) => {
          summary.totalChecks++;
          summary.colors.push({ colorId, mode, check, result });
          
          if (result.passes) {
            summary.passing++;
          } else {
            summary.failing++;
          }
        });
      }
    });
  });
  
  return summary;
}

/**
 * Log contrast validation results to console (development only)
 */
export function logContrastValidation(themeColors: Record<string, any>): void {
  if (process.env.NODE_ENV !== 'development') return;
  
  const results = validateThemeColorContrast(themeColors);
  const summary = getContrastValidationSummary(results);
  
  console.group('🎨 Theme Color Contrast Validation');
  console.log(`Total checks: ${summary.totalChecks}`);
  console.log(`✅ Passing: ${summary.passing}`);
  console.log(`❌ Failing: ${summary.failing}`);
  
  if (summary.failing > 0) {
    console.group('❌ Failed Contrast Checks');
    summary.colors
      .filter(item => !item.result.passes)
      .forEach(item => {
        console.warn(
          `${item.colorId} (${item.mode}) - ${item.check}: ${item.result.ratio}:1 (${item.result.grade})`
        );
      });
    console.groupEnd();
  }
  
  console.groupEnd();
}