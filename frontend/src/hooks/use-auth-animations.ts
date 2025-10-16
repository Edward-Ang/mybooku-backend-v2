import { useEffect, useRef, useCallback } from 'react';
import { useCustomTheme } from '@/contexts/theme-context';
import { ThemeTransitions } from '@/lib/theme-transitions';

/**
 * Hook for managing auth page animations and performance optimizations
 */
export function useAuthAnimations() {
  const { mounted, isUpdating } = useCustomTheme();
  const containerRef = useRef<HTMLDivElement>(null);
  const hasInitialized = useRef(false);

  // Initialize page animations when component mounts
  useEffect(() => {
    if (mounted && containerRef.current && !hasInitialized.current) {
      ThemeTransitions.addPageTransition(containerRef.current);
      hasInitialized.current = true;
    }
  }, [mounted]);

  // Handle theme switching performance
  useEffect(() => {
    if (isUpdating) {
      // Temporarily reduce animation complexity during theme switching
      document.documentElement.style.setProperty('--auth-transition-duration', '100ms');
    } else {
      // Restore normal animation timing
      document.documentElement.style.setProperty('--auth-transition-duration', '200ms');
    }
  }, [isUpdating]);

  // Optimized error display function
  const showError = useCallback((element: HTMLElement | null) => {
    if (element) {
      ThemeTransitions.addErrorAnimation(element);
    }
  }, []);

  // Optimized success display function
  const showSuccess = useCallback((element: HTMLElement | null) => {
    if (element) {
      ThemeTransitions.addSuccessAnimation(element);
    }
  }, []);

  // Optimized button interaction
  const handleButtonClick = useCallback((
    button: HTMLElement | null, 
    callback: () => void
  ) => {
    if (button) {
      ThemeTransitions.optimizeButtonInteraction(button, callback);
    } else {
      callback();
    }
  }, []);

  return {
    containerRef,
    showError,
    showSuccess,
    handleButtonClick,
    isAnimating: isUpdating,
  };
}