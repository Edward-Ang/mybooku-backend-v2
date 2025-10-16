import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ThemeTransitions } from '@/lib/theme-transitions';

// Mock DOM methods
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

Object.defineProperty(window, 'getComputedStyle', {
  value: () => ({
    getPropertyValue: () => '',
  }),
});

describe('ThemeTransitions', () => {
  beforeEach(() => {
    // Reset DOM state
    document.documentElement.className = '';
    document.documentElement.style.cssText = '';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('Theme initialization', () => {
    it('should disable transitions during initialization', () => {
      ThemeTransitions.disableTransitions();
      
      expect(document.documentElement.classList.contains('theme-initializing')).toBe(true);
    });

    it('should re-enable transitions after initialization', async () => {
      ThemeTransitions.disableTransitions();
      
      await waitFor(() => {
        expect(document.documentElement.classList.contains('theme-initializing')).toBe(false);
      }, { timeout: 200 });
    });

    it('should handle multiple disable calls gracefully', () => {
      ThemeTransitions.disableTransitions();
      ThemeTransitions.disableTransitions();
      
      expect(document.documentElement.classList.contains('theme-initializing')).toBe(true);
    });
  });

  describe('Theme switching optimization', () => {
    it('should optimize theme switch with callback', (done) => {
      let callbackExecuted = false;
      
      ThemeTransitions.optimizeThemeSwitch(() => {
        callbackExecuted = true;
      });
      
      // Should execute callback
      setTimeout(() => {
        expect(callbackExecuted).toBe(true);
        done();
      }, 50);
    });

    it('should handle theme switch without DOM', () => {
      // Mock document as undefined
      const originalDocument = global.document;
      // @ts-ignore
      delete global.document;
      
      let callbackExecuted = false;
      
      ThemeTransitions.optimizeThemeSwitch(() => {
        callbackExecuted = true;
      });
      
      expect(callbackExecuted).toBe(true);
      
      // Restore document
      global.document = originalDocument;
    });
  });

  describe('Animation utilities', () => {
    it('should add page transition animation', () => {
      const element = document.createElement('div');
      document.body.appendChild(element);
      
      ThemeTransitions.addPageTransition(element);
      
      expect(element.classList.contains('auth-page-enter')).toBe(true);
    });

    it('should add error animation', () => {
      const element = document.createElement('div');
      document.body.appendChild(element);
      
      ThemeTransitions.addErrorAnimation(element);
      
      expect(element.classList.contains('auth-error')).toBe(true);
    });

    it('should add success animation', () => {
      const element = document.createElement('div');
      document.body.appendChild(element);
      
      ThemeTransitions.addSuccessAnimation(element);
      
      expect(element.classList.contains('auth-success')).toBe(true);
    });

    it('should handle null elements gracefully', () => {
      expect(() => {
        ThemeTransitions.addPageTransition(null as any);
        ThemeTransitions.addErrorAnimation(null as any);
        ThemeTransitions.addSuccessAnimation(null as any);
      }).not.toThrow();
    });
  });

  describe('Button interaction optimization', () => {
    it('should optimize button interaction', (done) => {
      const button = document.createElement('button');
      document.body.appendChild(button);
      
      let callbackExecuted = false;
      
      ThemeTransitions.optimizeButtonInteraction(button, () => {
        callbackExecuted = true;
      });
      
      expect(button.style.transform).toBe('translateY(0px)');
      
      setTimeout(() => {
        expect(callbackExecuted).toBe(true);
        done();
      }, 150);
    });

    it('should handle null button gracefully', () => {
      let callbackExecuted = false;
      
      ThemeTransitions.optimizeButtonInteraction(null as any, () => {
        callbackExecuted = true;
      });
      
      expect(callbackExecuted).toBe(true);
    });
  });

  describe('Reduced motion support', () => {
    it('should respect reduced motion preferences', () => {
      // Mock prefers-reduced-motion: reduce
      window.matchMedia = jest.fn().mockImplementation(query => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }));
      
      ThemeTransitions.respectReducedMotion();
      
      expect(document.documentElement.classList.contains('reduce-motion')).toBe(true);
    });

    it('should handle normal motion preferences', () => {
      // Mock prefers-reduced-motion: no-preference
      window.matchMedia = jest.fn().mockImplementation(query => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      }));
      
      ThemeTransitions.respectReducedMotion();
      
      expect(document.documentElement.classList.contains('reduce-motion')).toBe(false);
    });
  });

  describe('Resource preloading', () => {
    it('should preload theme resources', () => {
      const originalAppendChild = document.body.appendChild;
      const originalRemoveChild = document.body.removeChild;
      
      let elementAdded = false;
      let elementRemoved = false;
      
      document.body.appendChild = jest.fn().mockImplementation((element) => {
        elementAdded = true;
        return element;
      });
      
      document.body.removeChild = jest.fn().mockImplementation((element) => {
        elementRemoved = true;
        return element;
      });
      
      ThemeTransitions.preloadThemeResources();
      
      expect(elementAdded).toBe(true);
      expect(elementRemoved).toBe(true);
      
      // Restore original methods
      document.body.appendChild = originalAppendChild;
      document.body.removeChild = originalRemoveChild;
    });
  });

  describe('Initialization', () => {
    it('should initialize without errors', () => {
      expect(() => {
        ThemeTransitions.initialize();
      }).not.toThrow();
    });

    it('should handle server-side rendering', () => {
      const originalDocument = global.document;
      // @ts-ignore
      delete global.document;
      
      expect(() => {
        ThemeTransitions.initialize();
      }).not.toThrow();
      
      // Restore document
      global.document = originalDocument;
    });
  });
});