import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import { GoogleAuthButton } from '../google-auth-button';
import { useCustomTheme } from '@/contexts/theme-context';

// Mock dependencies
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: jest.fn(),
}));

// Mock fetch globally
global.fetch = jest.fn();

// Mock sessionStorage
const mockSessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage,
});

// Mock window.location.href for redirect testing
delete (window as any).location;
(window as any).location = { href: '' };

describe('GoogleAuthButton - Responsive Design & Theme Integration', () => {
  const mockRouter = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    prefetch: jest.fn(),
  };

  const mockTheme = {
    mounted: true,
    resolvedTheme: 'light' as const,
    theme: 'light' as const,
    setTheme: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useCustomTheme as jest.Mock).mockReturnValue(mockTheme);
    (global.fetch as jest.Mock).mockClear();
    mockSessionStorage.setItem.mockClear();
    window.location.href = '';
  });

  describe('Responsive Design - Device Sizes', () => {
    it('has proper touch target size for mobile devices (minimum 44px)', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('min-h-[44px]');
      expect(button).toHaveClass('touch-manipulation');
    });

    it('adapts height for different screen sizes', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('h-11'); // Base height
      expect(button).toHaveClass('sm:min-h-[40px]'); // Smaller on larger screens
    });

    it('maintains full width across all device sizes', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('w-full');
    });

    it('has appropriate font size for readability', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('text-base');
      expect(button).toHaveClass('font-medium');
    });

    it('provides adequate spacing for touch interaction', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      const buttonContent = button.querySelector('.flex.items-center.justify-center.gap-3');
      expect(buttonContent).toBeInTheDocument();
      expect(buttonContent).toHaveClass('gap-3');
    });

    it('handles text truncation properly on small screens', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const buttonText = screen.getByText('Sign in with Google');
      expect(buttonText).toHaveClass('truncate');
    });
  });

  describe('Theme Integration - Light Mode', () => {
    beforeEach(() => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'light',
      });
    });

    it('applies correct light theme colors', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('bg-background');
      expect(button).toHaveClass('text-foreground');
      expect(button).toHaveClass('border-border/60');
    });

    it('has proper hover states in light theme', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('hover:bg-accent/50');
      expect(button).toHaveClass('hover:text-accent-foreground');
      expect(button).toHaveClass('hover:border-border');
    });

    it('maintains proper contrast ratios in light theme', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      // These classes ensure proper contrast
      expect(button).toHaveClass('text-foreground');
      expect(button).toHaveClass('bg-background');
    });

    it('has appropriate shadow in light theme', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('shadow-sm');
      expect(button).toHaveClass('hover:shadow-md');
    });
  });

  describe('Theme Integration - Dark Mode', () => {
    beforeEach(() => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'dark',
      });
    });

    it('applies correct dark theme colors', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('dark:bg-background');
      expect(button).toHaveClass('dark:border-border/40');
    });

    it('has proper hover states in dark theme', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('dark:hover:bg-accent/30');
      expect(button).toHaveClass('dark:hover:border-border/60');
    });

    it('has appropriate shadow in dark theme', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('dark:shadow-black/10');
      expect(button).toHaveClass('dark:hover:shadow-black/20');
    });

    it('maintains readability in dark theme', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      // Dark theme specific classes for readability
      expect(button).toHaveClass('dark:bg-background');
      expect(button).toHaveClass('dark:border-border/40');
    });
  });

  describe('Theme Transitions', () => {
    it('has smooth transition properties', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('transition-all');
      expect(button).toHaveClass('duration-200');
      expect(button).toHaveClass('ease-out');
    });

    it('handles theme switching without flash', () => {
      const { rerender } = render(<GoogleAuthButton mode="login" />);
      
      // Switch to dark theme
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'dark',
      });
      
      rerender(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('transition-all');
    });

    it('shows loading skeleton during theme initialization', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        mounted: false,
      });

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('animate-pulse');
      expect(button).toBeDisabled();
    });

    it('prevents hydration mismatch with proper mounting check', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        mounted: false,
      });

      render(<GoogleAuthButton mode="login" />);
      
      // Should render skeleton, not actual content
      expect(screen.queryByText('Sign in with Google')).not.toBeInTheDocument();
      
      // Should show loading state
      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
    });
  });

  describe('Accessibility Compliance', () => {
    it('has proper ARIA labels for screen readers', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label', 'Sign in with Google - Opens Google authentication in a new window');
    });

    it('provides proper focus indicators', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('focus-visible:ring-2');
      expect(button).toHaveClass('focus-visible:ring-primary/20');
      expect(button).toHaveClass('focus-visible:ring-offset-2');
      expect(button).toHaveClass('focus-visible:outline-none');
    });

    it('supports keyboard navigation', async () => {
      const user = userEvent.setup();
      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          clientId: 'test-client-id',
          redirectUri: 'http://localhost:3000/auth/google/callback',
          scope: ['email', 'profile'],
          state: 'test-state',
        }),
      });

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      button.focus();
      
      await user.keyboard('{Enter}');
      
      expect(global.fetch).toHaveBeenCalled();
    });

    it('provides screen reader updates during loading', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        const srUpdate = screen.getByText('Redirecting to Google for sign in...');
        expect(srUpdate).toBeInTheDocument();
        expect(srUpdate).toHaveClass('sr-only');
        expect(srUpdate).toHaveAttribute('aria-live', 'polite');
      });
    });

    it('has proper error announcement for screen readers', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Test error'));

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        const errorElement = screen.getByRole('alert');
        expect(errorElement).toBeInTheDocument();
        expect(errorElement).toHaveAttribute('aria-live', 'polite');
        expect(button).toHaveAttribute('aria-describedby', 'google-auth-error');
      });
    });

    it('maintains focus management during state changes', async () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      button.focus();
      
      expect(document.activeElement).toBe(button);
      
      // Button should remain focusable even when disabled during loading
      fireEvent.click(button);
      
      // Focus should still be manageable
      expect(button).toBeInTheDocument();
    });
  });

  describe('Interactive States', () => {
    it('has proper active state styling', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('active:scale-[0.98]');
      expect(button).toHaveClass('active:shadow-sm');
    });

    it('shows loading state with proper visual feedback', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(button).toHaveClass('cursor-wait');
        expect(button).toBeDisabled();
        
        const spinner = button.querySelector('.animate-spin');
        expect(spinner).toBeInTheDocument();
        
        const loadingOverlay = button.querySelector('.absolute.inset-0');
        expect(loadingOverlay).toBeInTheDocument();
      });
    });

    it('handles disabled state properly', () => {
      render(<GoogleAuthButton mode="login" disabled />);
      
      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
      expect(button).toHaveClass('disabled:opacity-60');
      expect(button).toHaveClass('disabled:cursor-not-allowed');
      expect(button).toHaveClass('disabled:transform-none');
    });
  });

  describe('Layout Issues Prevention', () => {
    it('prevents layout shift during loading', async () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      const initialHeight = button.getBoundingClientRect().height;
      
      // Trigger loading state
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));
      fireEvent.click(button);

      await waitFor(() => {
        const loadingHeight = button.getBoundingClientRect().height;
        expect(loadingHeight).toBe(initialHeight);
      });
    });

    it('maintains consistent button dimensions', () => {
      const { rerender } = render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('h-11');
      expect(button).toHaveClass('w-full');
      
      // Switch to signup mode
      rerender(<GoogleAuthButton mode="signup" />);
      
      const signupButton = screen.getByRole('button');
      expect(signupButton).toHaveClass('h-11');
      expect(signupButton).toHaveClass('w-full');
    });

    it('handles long text gracefully', () => {
      render(<GoogleAuthButton mode="signup" />);
      
      const buttonText = screen.getByText('Sign up with Google');
      expect(buttonText).toHaveClass('truncate');
      expect(buttonText).toHaveClass('font-medium');
    });
  });

  describe('Cross-Device Compatibility', () => {
    it('works properly on touch devices', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('touch-manipulation');
      
      // Simulate touch interaction
      fireEvent.touchStart(button);
      fireEvent.touchEnd(button);
      
      expect(button).toBeInTheDocument();
    });

    it('handles mouse interactions properly', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      
      fireEvent.mouseEnter(button);
      fireEvent.mouseLeave(button);
      fireEvent.mouseDown(button);
      fireEvent.mouseUp(button);
      
      expect(button).toBeInTheDocument();
    });

    it('maintains proper spacing on different screen densities', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      const content = button.querySelector('.gap-3');
      
      expect(content).toHaveClass('gap-3');
      expect(button).toHaveClass('min-h-[44px]');
    });
  });

  describe('Error State Responsiveness', () => {
    it('displays error messages responsively', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        const errorElement = screen.getByRole('alert');
        expect(errorElement).toHaveClass('text-sm');
        expect(errorElement).toHaveClass('p-2');
        expect(errorElement).toHaveClass('rounded-md');
      });
    });

    it('handles error state theme transitions', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Test error'));

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        const errorElement = screen.getByRole('alert');
        expect(errorElement).toHaveClass('bg-destructive/10');
        expect(errorElement).toHaveClass('border-destructive/20');
        expect(errorElement).toHaveClass('text-destructive');
      });
    });
  });
});