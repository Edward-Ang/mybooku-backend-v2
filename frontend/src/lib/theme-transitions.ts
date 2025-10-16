/**
 * Theme transition utilities for optimized performance and smooth animations
 */

export class ThemeTransitions {
  private static isInitializing = false;
  private static transitionTimeout: NodeJS.Timeout | null = null;

  /**
   * Temporarily disable transitions during theme initialization to prevent flash
   */
  static disableTransitions() {
    if (typeof document === 'undefined') return;
    
    this.isInitializing = true;
    document.documentElement.classList.add('theme-initializing');
    
    // Clear any existing timeout
    if (this.transitionTimeout) {
      clearTimeout(this.transitionTimeout);
    }
    
    // Re-enable transitions after a short delay
    this.transitionTimeout = setTimeout(() => {
      this.enableTransitions();
    }, 100);
  }

  /**
   * Re-enable transitions after theme initialization
   */
  static enableTransitions() {
    if (typeof document === 'undefined') return;
    
    this.isInitializing = false;
    document.documentElement.classList.remove('theme-initializing');
    
    if (this.transitionTimeout) {
      clearTimeout(this.transitionTimeout);
      this.transitionTimeout = null;
    }
  }

  /**
   * Optimize theme switching performance by batching DOM updates
   */
  static optimizeThemeSwitch(callback: () => void) {
    if (typeof document === 'undefined') {
      callback();
      return;
    }

    // Use requestAnimationFrame for smooth transitions
    requestAnimationFrame(() => {
      // Temporarily disable transitions for instant visual feedback
      this.disableTransitions();
      
      // Apply theme changes
      callback();
      
      // Re-enable transitions after DOM updates
      requestAnimationFrame(() => {
        this.enableTransitions();
        // Ensure Radix UI components maintain their animations
        this.preserveOverlayAnimations();
      });
    });
  }

  /**
   * Preload theme-related resources for faster switching
   */
  static preloadThemeResources() {
    if (typeof document === 'undefined') return;

    // Preload CSS custom properties by forcing a style calculation
    const testElement = document.createElement('div');
    testElement.style.cssText = `
      color: hsl(var(--primary));
      background-color: hsl(var(--background));
      border-color: hsl(var(--border));
    `;
    testElement.style.position = 'absolute';
    testElement.style.visibility = 'hidden';
    testElement.style.pointerEvents = 'none';
    
    document.body.appendChild(testElement);
    
    // Force style calculation
    window.getComputedStyle(testElement);
    
    // Clean up
    document.body.removeChild(testElement);
  }

  /**
   * Add smooth page transition for auth pages
   */
  static addPageTransition(element: HTMLElement) {
    if (!element) return;

    element.classList.add('auth-page-enter');
    
    // Remove the class after animation completes
    setTimeout(() => {
      element.classList.remove('auth-page-enter');
    }, 400);
  }

  /**
   * Add error animation to elements
   */
  static addErrorAnimation(element: HTMLElement) {
    if (!element) return;

    element.classList.add('auth-error');
    
    // Remove the class after animation completes
    setTimeout(() => {
      element.classList.remove('auth-error');
    }, 300);
  }

  /**
   * Add success animation to elements
   */
  static addSuccessAnimation(element: HTMLElement) {
    if (!element) return;

    element.classList.add('auth-success');
    
    // Remove the class after animation completes
    setTimeout(() => {
      element.classList.remove('auth-success');
    }, 300);
  }

  /**
   * Optimize button interactions with proper timing
   */
  static optimizeButtonInteraction(button: HTMLElement, callback: () => void) {
    if (!button) {
      callback();
      return;
    }

    // Add active state
    button.style.transform = 'translateY(0)';
    
    // Execute callback after visual feedback
    setTimeout(callback, 100);
  }

  /**
   * Handle reduced motion preferences
   */
  static respectReducedMotion() {
    if (typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    
    if (prefersReducedMotion) {
      document.documentElement.style.setProperty('--transition-duration', '0ms');
      document.documentElement.classList.add('reduce-motion');
    } else {
      document.documentElement.style.removeProperty('--transition-duration');
      document.documentElement.classList.remove('reduce-motion');
    }
  }

  /**
   * Ensure overlay components maintain proper animations
   */
  static preserveOverlayAnimations() {
    if (typeof document === 'undefined') return;

    // Find all Radix UI components and ensure they don't inherit global transitions
    const radixSelectors = [
      '[data-radix-popper-content-wrapper]',
      '[data-radix-popper-content-wrapper] *',
      '[data-radix-tooltip-content]',
      '[data-radix-tooltip-content] *',
      '[data-radix-dialog-overlay]',
      '[data-radix-dialog-overlay] *',
      '[data-radix-dialog-content]',
      '[data-radix-dialog-content] *',
      '[data-radix-dropdown-menu-content]',
      '[data-radix-dropdown-menu-content] *',
      '[data-radix-select-content]',
      '[data-radix-select-content] *',
      '[data-radix-select-trigger]',
      '[data-radix-tooltip-trigger]',
      '[data-state]',
      '[data-radix-collection-item]'
    ];

    radixSelectors.forEach(selector => {
      const elements = document.querySelectorAll(selector);
      elements.forEach(element => {
        (element as HTMLElement).style.transition = 'none';
      });
    });
  }

  /**
   * Initialize theme transitions system
   */
  static initialize() {
    if (typeof document === 'undefined') return;

    // Respect user's motion preferences
    this.respectReducedMotion();
    
    // Listen for motion preference changes
    if (typeof window !== 'undefined') {
      const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      mediaQuery.addEventListener('change', () => {
        this.respectReducedMotion();
      });
    }

    // Preload theme resources
    this.preloadThemeResources();
    
    // Preserve overlay animations
    this.preserveOverlayAnimations();
    
    // Set up mutation observer to handle dynamically added overlays
    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver(() => {
        this.preserveOverlayAnimations();
      });
      
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['data-state', 'data-radix-popper-content-wrapper']
      });
    }
  }
}

// Auto-initialize when module loads
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      ThemeTransitions.initialize();
    });
  } else {
    ThemeTransitions.initialize();
  }
}