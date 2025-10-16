/**
 * Accessibility Utilities
 * Utilities for managing focus, keyboard navigation, and screen reader support
 */

import { RefObject, useEffect, useRef, useCallback } from 'react';

// Focus management utilities
export class FocusManager {
  private static previousFocus: HTMLElement | null = null;
  private static focusStack: HTMLElement[] = [];

  /**
   * Save the currently focused element
   */
  static saveFocus(): void {
    const activeElement = document.activeElement as HTMLElement;
    if (activeElement && activeElement !== document.body) {
      this.previousFocus = activeElement;
      this.focusStack.push(activeElement);
    }
  }

  /**
   * Restore focus to the previously saved element
   */
  static restoreFocus(): void {
    const elementToFocus = this.focusStack.pop() || this.previousFocus;
    if (elementToFocus && elementToFocus.isConnected) {
      // Use setTimeout to ensure the element is ready to receive focus
      setTimeout(() => {
        elementToFocus.focus();
      }, 0);
    }
    this.previousFocus = null;
  }

  /**
   * Trap focus within a container element
   */
  static trapFocus(container: HTMLElement): () => void {
    const focusableElements = this.getFocusableElements(container);
    if (focusableElements.length === 0) return () => {};

    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];

    // Focus the first element initially
    firstElement.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;

      if (event.shiftKey) {
        // Shift + Tab: moving backwards
        if (document.activeElement === firstElement) {
          event.preventDefault();
          lastElement.focus();
        }
      } else {
        // Tab: moving forwards
        if (document.activeElement === lastElement) {
          event.preventDefault();
          firstElement.focus();
        }
      }
    };

    container.addEventListener('keydown', handleKeyDown);

    // Return cleanup function
    return () => {
      container.removeEventListener('keydown', handleKeyDown);
    };
  }

  /**
   * Get all focusable elements within a container
   */
  static getFocusableElements(container: HTMLElement): HTMLElement[] {
    const focusableSelectors = [
      'button:not([disabled])',
      'input:not([disabled])',
      'select:not([disabled])',
      'textarea:not([disabled])',
      'a[href]',
      '[tabindex]:not([tabindex="-1"])',
      '[contenteditable="true"]'
    ].join(', ');

    return Array.from(container.querySelectorAll(focusableSelectors))
      .filter((element) => {
        const htmlElement = element as HTMLElement;
        return htmlElement.offsetParent !== null && 
               !htmlElement.hasAttribute('aria-hidden') &&
               window.getComputedStyle(htmlElement).visibility !== 'hidden';
      }) as HTMLElement[];
  }

  /**
   * Move focus to the next focusable element
   */
  static focusNext(container: HTMLElement): void {
    const focusableElements = this.getFocusableElements(container);
    const currentIndex = focusableElements.indexOf(document.activeElement as HTMLElement);
    const nextIndex = (currentIndex + 1) % focusableElements.length;
    focusableElements[nextIndex]?.focus();
  }

  /**
   * Move focus to the previous focusable element
   */
  static focusPrevious(container: HTMLElement): void {
    const focusableElements = this.getFocusableElements(container);
    const currentIndex = focusableElements.indexOf(document.activeElement as HTMLElement);
    const previousIndex = currentIndex <= 0 ? focusableElements.length - 1 : currentIndex - 1;
    focusableElements[previousIndex]?.focus();
  }
}

// Screen reader utilities
export class ScreenReaderUtils {
  /**
   * Announce a message to screen readers
   */
  static announce(message: string, priority: 'polite' | 'assertive' = 'polite'): void {
    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', priority);
    announcer.setAttribute('aria-atomic', 'true');
    announcer.className = 'sr-only';
    announcer.textContent = message;
    
    document.body.appendChild(announcer);
    
    // Remove the announcer after a delay
    setTimeout(() => {
      document.body.removeChild(announcer);
    }, 1000);
  }

  /**
   * Create a live region for dynamic content updates
   */
  static createLiveRegion(id: string, priority: 'polite' | 'assertive' = 'polite'): HTMLElement {
    let liveRegion = document.getElementById(id);
    
    if (!liveRegion) {
      liveRegion = document.createElement('div');
      liveRegion.id = id;
      liveRegion.setAttribute('aria-live', priority);
      liveRegion.setAttribute('aria-atomic', 'true');
      liveRegion.className = 'sr-only';
      document.body.appendChild(liveRegion);
    }
    
    return liveRegion;
  }

  /**
   * Update a live region with new content
   */
  static updateLiveRegion(id: string, message: string): void {
    const liveRegion = document.getElementById(id);
    if (liveRegion) {
      liveRegion.textContent = message;
    }
  }
}

// Keyboard navigation utilities
export class KeyboardNavigation {
  /**
   * Handle arrow key navigation in a list
   */
  static handleArrowNavigation(
    event: KeyboardEvent,
    container: HTMLElement,
    orientation: 'vertical' | 'horizontal' = 'vertical'
  ): boolean {
    const { key } = event;
    const isVertical = orientation === 'vertical';
    const nextKeys = isVertical ? ['ArrowDown'] : ['ArrowRight'];
    const prevKeys = isVertical ? ['ArrowUp'] : ['ArrowLeft'];

    if ([...nextKeys, ...prevKeys].includes(key)) {
      event.preventDefault();
      
      if (nextKeys.includes(key)) {
        FocusManager.focusNext(container);
      } else {
        FocusManager.focusPrevious(container);
      }
      
      return true;
    }
    
    return false;
  }

  /**
   * Handle Home/End key navigation
   */
  static handleHomeEndNavigation(event: KeyboardEvent, container: HTMLElement): boolean {
    const { key } = event;
    
    if (key === 'Home' || key === 'End') {
      event.preventDefault();
      
      const focusableElements = FocusManager.getFocusableElements(container);
      if (focusableElements.length === 0) return false;
      
      if (key === 'Home') {
        focusableElements[0].focus();
      } else {
        focusableElements[focusableElements.length - 1].focus();
      }
      
      return true;
    }
    
    return false;
  }

  /**
   * Handle Escape key to close dialogs/menus
   */
  static handleEscapeKey(event: KeyboardEvent, onEscape: () => void): boolean {
    if (event.key === 'Escape') {
      event.preventDefault();
      onEscape();
      return true;
    }
    return false;
  }
}

// Touch and mobile accessibility utilities
export class TouchAccessibility {
  /**
   * Check if the device supports touch
   */
  static isTouchDevice(): boolean {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  /**
   * Get the minimum touch target size (44px recommended by WCAG)
   */
  static getMinTouchTargetSize(): number {
    return 44; // pixels
  }

  /**
   * Check if an element meets minimum touch target size
   */
  static meetsMinTouchTarget(element: HTMLElement): boolean {
    const rect = element.getBoundingClientRect();
    const minSize = this.getMinTouchTargetSize();
    return rect.width >= minSize && rect.height >= minSize;
  }
}

// Color contrast utilities
export class ColorContrastUtils {
  /**
   * Calculate relative luminance of a color
   */
  static getRelativeLuminance(r: number, g: number, b: number): number {
    const [rs, gs, bs] = [r, g, b].map(c => {
      c = c / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  /**
   * Calculate contrast ratio between two colors
   */
  static getContrastRatio(color1: [number, number, number], color2: [number, number, number]): number {
    const l1 = this.getRelativeLuminance(...color1);
    const l2 = this.getRelativeLuminance(...color2);
    
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    
    return (lighter + 0.05) / (darker + 0.05);
  }

  /**
   * Check if color combination meets WCAG AA standards (4.5:1 ratio)
   */
  static meetsWCAGAA(foreground: [number, number, number], background: [number, number, number]): boolean {
    return this.getContrastRatio(foreground, background) >= 4.5;
  }

  /**
   * Check if color combination meets WCAG AAA standards (7:1 ratio)
   */
  static meetsWCAGAAA(foreground: [number, number, number], background: [number, number, number]): boolean {
    return this.getContrastRatio(foreground, background) >= 7;
  }
}

// React hooks for accessibility
export function useFocusTrap(isActive: boolean, containerRef: RefObject<HTMLElement>) {
  useEffect(() => {
    if (!isActive || !containerRef.current) return;

    FocusManager.saveFocus();
    const cleanup = FocusManager.trapFocus(containerRef.current);

    return () => {
      cleanup();
      FocusManager.restoreFocus();
    };
  }, [isActive, containerRef]);
}

export function useKeyboardNavigation(
  containerRef: RefObject<HTMLElement>,
  options: {
    orientation?: 'vertical' | 'horizontal';
    onEscape?: () => void;
    enableHomeEnd?: boolean;
  } = {}
) {
  const { orientation = 'vertical', onEscape, enableHomeEnd = true } = options;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      // Handle escape key
      if (onEscape && KeyboardNavigation.handleEscapeKey(event, onEscape)) {
        return;
      }

      // Handle arrow navigation
      if (KeyboardNavigation.handleArrowNavigation(event, container, orientation)) {
        return;
      }

      // Handle Home/End navigation
      if (enableHomeEnd && KeyboardNavigation.handleHomeEndNavigation(event, container)) {
        return;
      }
    };

    container.addEventListener('keydown', handleKeyDown);
    return () => container.removeEventListener('keydown', handleKeyDown);
  }, [containerRef, orientation, onEscape, enableHomeEnd]);
}

export function useAnnouncer() {
  const announce = useCallback((message: string, priority: 'polite' | 'assertive' = 'polite') => {
    ScreenReaderUtils.announce(message, priority);
  }, []);

  return { announce };
}

export function useLiveRegion(id: string, priority: 'polite' | 'assertive' = 'polite') {
  const liveRegionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    liveRegionRef.current = ScreenReaderUtils.createLiveRegion(id, priority);
    
    return () => {
      const element = document.getElementById(id);
      if (element) {
        document.body.removeChild(element);
      }
    };
  }, [id, priority]);

  const updateLiveRegion = useCallback((message: string) => {
    ScreenReaderUtils.updateLiveRegion(id, message);
  }, [id]);

  return { updateLiveRegion };
}

// Accessibility constants
export const ACCESSIBILITY_CONSTANTS = {
  MIN_TOUCH_TARGET_SIZE: 44,
  FOCUS_DELAY: 50,
  ANNOUNCEMENT_DELAY: 100,
  WCAG_AA_CONTRAST_RATIO: 4.5,
  WCAG_AAA_CONTRAST_RATIO: 7,
  
  ARIA_LABELS: {
    NOTIFICATION_ICON: 'Notifications',
    NOTIFICATION_DIALOG: 'Notifications dialog',
    NOTIFICATION_LIST: 'Notification list',
    NOTIFICATION_ITEM: 'Notification',
    MARK_AS_READ: 'Mark as read',
    DELETE_NOTIFICATION: 'Delete notification',
    MARK_ALL_READ: 'Mark all notifications as read',
    CLOSE_DIALOG: 'Close notifications dialog',
    NOTIFICATION_SETTINGS: 'Notification settings',
  },
  
  LIVE_REGION_IDS: {
    NOTIFICATION_STATUS: 'notification-status-live-region',
    NOTIFICATION_COUNT: 'notification-count-live-region',
    OPERATION_STATUS: 'operation-status-live-region',
  }
};