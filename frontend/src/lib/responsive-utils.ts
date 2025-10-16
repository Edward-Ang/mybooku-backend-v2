/**
 * Responsive Design Utilities
 * Utilities for handling responsive design and mobile accessibility
 */

import { useEffect, useState } from 'react';

// Breakpoint constants
export const BREAKPOINTS = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

// Touch device detection
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    // @ts-ignore - for older browsers
    navigator.msMaxTouchPoints > 0
  );
}

// Mobile device detection (more comprehensive)
export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  
  const userAgent = navigator.userAgent.toLowerCase();
  const mobileKeywords = [
    'android', 'webos', 'iphone', 'ipad', 'ipod', 
    'blackberry', 'windows phone', 'mobile'
  ];
  
  return mobileKeywords.some(keyword => userAgent.includes(keyword)) || 
         window.innerWidth < BREAKPOINTS.md;
}

// Screen size detection
export function getScreenSize(): 'sm' | 'md' | 'lg' | 'xl' | '2xl' {
  if (typeof window === 'undefined') return 'lg';
  
  const width = window.innerWidth;
  
  if (width < BREAKPOINTS.sm) return 'sm';
  if (width < BREAKPOINTS.md) return 'sm';
  if (width < BREAKPOINTS.lg) return 'md';
  if (width < BREAKPOINTS.xl) return 'lg';
  if (width < BREAKPOINTS['2xl']) return 'xl';
  return '2xl';
}

// Viewport utilities
export function getViewportDimensions() {
  if (typeof window === 'undefined') {
    return { width: 1024, height: 768 };
  }
  
  return {
    width: window.innerWidth,
    height: window.innerHeight,
  };
}

// Safe area utilities (for devices with notches, etc.)
export function getSafeAreaInsets() {
  if (typeof window === 'undefined' || !CSS.supports('padding-top', 'env(safe-area-inset-top)')) {
    return { top: 0, right: 0, bottom: 0, left: 0 };
  }
  
  const computedStyle = getComputedStyle(document.documentElement);
  
  return {
    top: parseInt(computedStyle.getPropertyValue('--safe-area-inset-top') || '0', 10),
    right: parseInt(computedStyle.getPropertyValue('--safe-area-inset-right') || '0', 10),
    bottom: parseInt(computedStyle.getPropertyValue('--safe-area-inset-bottom') || '0', 10),
    left: parseInt(computedStyle.getPropertyValue('--safe-area-inset-left') || '0', 10),
  };
}

// React hooks for responsive behavior
export function useScreenSize() {
  const [screenSize, setScreenSize] = useState<'sm' | 'md' | 'lg' | 'xl' | '2xl'>('lg');
  
  useEffect(() => {
    const updateScreenSize = () => {
      setScreenSize(getScreenSize());
    };
    
    updateScreenSize();
    window.addEventListener('resize', updateScreenSize);
    
    return () => window.removeEventListener('resize', updateScreenSize);
  }, []);
  
  return screenSize;
}

export function useIsMobile() {
  const [isMobile, setIsMobile] = useState(false);
  
  useEffect(() => {
    const updateIsMobile = () => {
      setIsMobile(isMobileDevice());
    };
    
    updateIsMobile();
    window.addEventListener('resize', updateIsMobile);
    
    return () => window.removeEventListener('resize', updateIsMobile);
  }, []);
  
  return isMobile;
}

export function useIsTouch() {
  const [isTouch, setIsTouch] = useState(false);
  
  useEffect(() => {
    setIsTouch(isTouchDevice());
  }, []);
  
  return isTouch;
}

export function useViewportDimensions() {
  const [dimensions, setDimensions] = useState(getViewportDimensions());
  
  useEffect(() => {
    const updateDimensions = () => {
      setDimensions(getViewportDimensions());
    };
    
    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);
  
  return dimensions;
}

// Touch target size utilities
export const TOUCH_TARGET_SIZES = {
  minimum: 44, // WCAG AA minimum
  recommended: 48, // WCAG AAA recommended
  comfortable: 56, // Extra comfortable for accessibility
} as const;

export function getTouchTargetSize(level: 'minimum' | 'recommended' | 'comfortable' = 'minimum'): number {
  return TOUCH_TARGET_SIZES[level];
}

// Responsive class utilities
export function getResponsiveTouchClasses(baseClasses: string = ''): string {
  return [
    baseClasses,
    // Minimum touch targets on mobile
    'min-h-[44px] min-w-[44px]',
    // Smaller on desktop
    'sm:min-h-[36px] sm:min-w-[36px]',
    // Touch manipulation
    'touch-manipulation',
    // Better spacing on mobile
    'p-2 sm:p-1',
  ].filter(Boolean).join(' ');
}

export function getResponsiveTextClasses(baseClasses: string = ''): string {
  return [
    baseClasses,
    // Larger text on mobile for better readability
    'text-base sm:text-sm',
    // Better line height on mobile
    'leading-relaxed sm:leading-normal',
  ].filter(Boolean).join(' ');
}

export function getResponsiveSpacingClasses(baseClasses: string = ''): string {
  return [
    baseClasses,
    // More generous spacing on mobile
    'gap-4 sm:gap-2',
    'p-4 sm:p-3',
    'mb-4 sm:mb-2',
  ].filter(Boolean).join(' ');
}

// Media query utilities for CSS-in-JS
export const mediaQueries = {
  sm: `@media (min-width: ${BREAKPOINTS.sm}px)`,
  md: `@media (min-width: ${BREAKPOINTS.md}px)`,
  lg: `@media (min-width: ${BREAKPOINTS.lg}px)`,
  xl: `@media (min-width: ${BREAKPOINTS.xl}px)`,
  '2xl': `@media (min-width: ${BREAKPOINTS['2xl']}px)`,
  
  // Utility queries
  mobile: `@media (max-width: ${BREAKPOINTS.md - 1}px)`,
  desktop: `@media (min-width: ${BREAKPOINTS.md}px)`,
  touch: '@media (hover: none) and (pointer: coarse)',
  mouse: '@media (hover: hover) and (pointer: fine)',
  
  // Accessibility queries
  reducedMotion: '@media (prefers-reduced-motion: reduce)',
  highContrast: '@media (prefers-contrast: high)',
  darkMode: '@media (prefers-color-scheme: dark)',
  lightMode: '@media (prefers-color-scheme: light)',
} as const;

// Orientation utilities
export function getOrientation(): 'portrait' | 'landscape' {
  if (typeof window === 'undefined') return 'landscape';
  
  return window.innerHeight > window.innerWidth ? 'portrait' : 'landscape';
}

export function useOrientation() {
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape');
  
  useEffect(() => {
    const updateOrientation = () => {
      setOrientation(getOrientation());
    };
    
    updateOrientation();
    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
    };
  }, []);
  
  return orientation;
}

// Accessibility preference detection
export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function prefersHighContrast(): boolean {
  if (typeof window === 'undefined') return false;
  
  return window.matchMedia('(prefers-contrast: high)').matches;
}

export function prefersDarkMode(): boolean {
  if (typeof window === 'undefined') return false;
  
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function useAccessibilityPreferences() {
  const [preferences, setPreferences] = useState({
    reducedMotion: false,
    highContrast: false,
    darkMode: false,
  });
  
  useEffect(() => {
    const updatePreferences = () => {
      setPreferences({
        reducedMotion: prefersReducedMotion(),
        highContrast: prefersHighContrast(),
        darkMode: prefersDarkMode(),
      });
    };
    
    updatePreferences();
    
    // Listen for changes
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const highContrastQuery = window.matchMedia('(prefers-contrast: high)');
    const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const handleChange = () => updatePreferences();
    
    reducedMotionQuery.addEventListener('change', handleChange);
    highContrastQuery.addEventListener('change', handleChange);
    darkModeQuery.addEventListener('change', handleChange);
    
    return () => {
      reducedMotionQuery.removeEventListener('change', handleChange);
      highContrastQuery.removeEventListener('change', handleChange);
      darkModeQuery.removeEventListener('change', handleChange);
    };
  }, []);
  
  return preferences;
}

// Responsive container utilities
export function getResponsiveContainerClasses(): string {
  return [
    // Base container
    'w-full max-w-full',
    // Mobile-first responsive widths
    'px-4 sm:px-6 lg:px-8',
    // Safe area support
    'pl-[max(1rem,env(safe-area-inset-left))]',
    'pr-[max(1rem,env(safe-area-inset-right))]',
    'pt-[max(1rem,env(safe-area-inset-top))]',
    'pb-[max(1rem,env(safe-area-inset-bottom))]',
  ].join(' ');
}

// Focus management for mobile
export function shouldUseFocusVisible(): boolean {
  // Only show focus indicators on keyboard navigation, not touch
  return !isTouchDevice();
}

export function getResponsiveFocusClasses(): string {
  return [
    // Base focus styles
    'focus-visible:outline-none',
    'focus-visible:ring-2',
    'focus-visible:ring-ring',
    'focus-visible:ring-offset-2',
    // Adjust ring offset for mobile
    'focus-visible:ring-offset-1 sm:focus-visible:ring-offset-2',
    // Better visibility on mobile
    'focus-visible:ring-opacity-75 sm:focus-visible:ring-opacity-100',
  ].join(' ');
}