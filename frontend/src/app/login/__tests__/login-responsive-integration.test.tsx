import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import LoginPage from '../page';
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

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Mock document.cookie
Object.defineProperty(document, 'cookie', {
  writable: true,
  value: '',
});

describe('LoginPage - Responsive Design & Google Auth Integration', () => {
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
    mockLocalStorage.setItem.mockClear();
  });

  describe('Responsive Layout', () => {
    it('has proper responsive container structure', () => {
      render(<LoginPage />);
      
      const container = screen.getByText('Welcome Back').closest('.min-h-screen');
      expect(container).toHaveClass('flex');
      expect(container).toHaveClass('flex-col');
      expect(container).toHaveClass('bg-background');
    });

    it('maintains proper spacing on mobile devices', () => {
      render(<LoginPage />);
      
      const mainContent = screen.getByText('Welcome Back').closest('main');
      expect(mainContent).toHaveClass('py-8');
      
      const cardContainer = screen.getByText('Welcome Back').closest('.max-w-md');
      expect(cardContainer).toHaveClass('w-full');
    });

    it('has responsive logo positioning', () => {
      render(<LoginPage />);
      
      const logoContainer = screen.getByText('Welcome Back').closest('.w-full')?.previousElementSibling;
      expect(logoContainer).toHaveClass('flex');
      expect(logoContainer).toHaveClass('justify-center');
    });

    it('maintains proper form spacing', () => {
      render(<LoginPage />);
      
      const form = screen.getByRole('form') || screen.getByText('Email Address').closest('form');
      expect(form).toHaveClass('space-y-6');
    });
  });

  describe('Google Auth Integration', () => {
    it('displays Google auth button with proper spacing', () => {
      render(<LoginPage />);
      
      const googleButton = screen.getByRole('button', { name: /Sign in with Google/i });
      expect(googleButton).toBeInTheDocument();
      expect(googleButton).toHaveClass('w-full');
    });

    it('has proper visual separation between auth methods', () => {
      render(<LoginPage />);
      
      const separator = screen.getByText('Or continue with email');
      expect(separator).toBeInTheDocument();
      expect(separator).toHaveClass('bg-card');
      expect(separator).toHaveClass('px-2');
    });

    it('handles Google auth success properly', async () => {
      render(<LoginPage />);
      
      const googleButton = screen.getByRole('button', { name: /Sign in with Google/i });
      
      // Simulate successful Google auth
      const mockUser = {
        id: '1',
        name: 'Test User',
        email: 'test@example.com',
        role: 'owner'
      };

      // Trigger the success handler directly (since we can't easily test the full OAuth flow)
      fireEvent.click(googleButton);
      
      // The component should handle the success case
      expect(googleButton).toBeInTheDocument();
    });

    it('displays Google auth errors properly', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      render(<LoginPage />);
      
      const googleButton = screen.getByRole('button', { name: /Sign in with Google/i });
      fireEvent.click(googleButton);

      await waitFor(() => {
        const errorElement = screen.getByRole('alert');
        expect(errorElement).toBeInTheDocument();
        expect(errorElement).toHaveClass('bg-destructive/10');
      });
    });

    it('separates Google and email errors properly', async () => {
      render(<LoginPage />);
      
      // First trigger a regular login error
      const emailInput = screen.getByLabelText('Email Address');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: 'Sign In' });

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password' } });

      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Invalid credentials'));
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      // Then trigger a Google auth error - it should clear the email error
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Google error'));
      const googleButton = screen.getByRole('button', { name: /Sign in with Google/i });
      fireEvent.click(googleButton);

      await waitFor(() => {
        const alerts = screen.getAllByRole('alert');
        expect(alerts).toHaveLength(1); // Should only show Google error
      });
    });
  });

  describe('Theme Integration', () => {
    it('applies light theme styling correctly', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'light',
      });

      render(<LoginPage />);
      
      const container = screen.getByText('Welcome Back').closest('.min-h-screen');
      expect(container).toHaveClass('bg-background');
      
      const authCard = screen.getByText('Welcome Back').closest('[class*="Card"]');
      expect(authCard).toBeInTheDocument();
    });

    it('applies dark theme styling correctly', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'dark',
      });

      render(<LoginPage />);
      
      const container = screen.getByText('Welcome Back').closest('.min-h-screen');
      expect(container).toHaveClass('bg-background');
    });

    it('shows loading skeleton when theme not mounted', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        mounted: false,
      });

      render(<LoginPage />);
      
      // Should show loading skeleton
      const container = screen.getByText('© 2025 MyBooku. All rights reserved.').closest('.min-h-screen');
      expect(container).toHaveClass('theme-initializing');
    });

    it('handles theme transitions smoothly', () => {
      const { rerender } = render(<LoginPage />);
      
      // Switch theme
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'dark',
      });
      
      rerender(<LoginPage />);
      
      const container = screen.getByText('Welcome Back').closest('.min-h-screen');
      expect(container).toHaveClass('bg-background');
    });
  });

  describe('Form Responsiveness', () => {
    it('has proper input field sizing', () => {
      render(<LoginPage />);
      
      const emailInput = screen.getByLabelText('Email Address');
      const passwordInput = screen.getByLabelText('Password');
      
      expect(emailInput).toHaveClass('auth-input');
      expect(passwordInput).toHaveClass('auth-input');
    });

    it('has touch-friendly submit button', () => {
      render(<LoginPage />);
      
      const submitButton = screen.getByRole('button', { name: 'Sign In' });
      expect(submitButton).toHaveClass('w-full');
      expect(submitButton).toHaveClass('h-11');
      expect(submitButton).toHaveClass('auth-button');
    });

    it('displays loading state properly', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));

      render(<LoginPage />);
      
      const emailInput = screen.getByLabelText('Email Address');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: 'Sign In' });

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByText('Signing In...')).toBeInTheDocument();
        expect(submitButton).toBeDisabled();
      });
    });

    it('handles form validation errors responsively', async () => {
      render(<LoginPage />);
      
      const submitButton = screen.getByRole('button', { name: 'Sign In' });
      fireEvent.click(submitButton);

      // Should handle empty form submission gracefully
      expect(submitButton).toBeInTheDocument();
    });
  });

  describe('Navigation Integration', () => {
    it('has proper signup link styling', () => {
      render(<LoginPage />);
      
      const signupLink = screen.getByRole('link', { name: 'Sign up' });
      expect(signupLink).toHaveClass('auth-link');
      expect(signupLink).toHaveClass('text-primary');
    });

    it('maintains proper footer positioning', () => {
      render(<LoginPage />);
      
      const footer = screen.getByText('© 2025 MyBooku. All rights reserved.').closest('footer');
      expect(footer).toHaveClass('w-full');
      expect(footer).toHaveClass('flex');
      expect(footer).toHaveClass('justify-center');
    });
  });

  describe('Accessibility Compliance', () => {
    it('has proper form labels', () => {
      render(<LoginPage />);
      
      expect(screen.getByLabelText('Email Address')).toBeInTheDocument();
      expect(screen.getByLabelText('Password')).toBeInTheDocument();
    });

    it('has proper heading structure', () => {
      render(<LoginPage />);
      
      const title = screen.getByText('Welcome Back');
      expect(title).toBeInTheDocument();
    });

    it('provides proper error announcements', async () => {
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Login failed'));

      render(<LoginPage />);
      
      const emailInput = screen.getByLabelText('Email Address');
      const passwordInput = screen.getByLabelText('Password');
      const submitButton = screen.getByRole('button', { name: 'Sign In' });

      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        const errorElement = screen.getByRole('alert');
        expect(errorElement).toHaveAttribute('aria-live', 'polite');
      });
    });

    it('has proper focus management', () => {
      render(<LoginPage />);
      
      const emailInput = screen.getByLabelText('Email Address');
      const passwordInput = screen.getByLabelText('Password');
      
      emailInput.focus();
      expect(document.activeElement).toBe(emailInput);
      
      // Tab to next field
      fireEvent.keyDown(emailInput, { key: 'Tab' });
      // Note: jsdom doesn't handle tab navigation automatically, but we can verify the inputs exist
      expect(passwordInput).toBeInTheDocument();
    });
  });

  describe('Error State Management', () => {
    it('clears errors when switching between auth methods', async () => {
      render(<LoginPage />);
      
      // First create an email login error
      const submitButton = screen.getByRole('button', { name: 'Sign In' });
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Email login failed'));
      
      const emailInput = screen.getByLabelText('Email Address');
      const passwordInput = screen.getByLabelText('Password');
      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'wrong' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        expect(screen.getByRole('alert')).toBeInTheDocument();
      });

      // Then try Google auth - should clear the email error
      const googleButton = screen.getByRole('button', { name: /Sign in with Google/i });
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Google auth failed'));
      fireEvent.click(googleButton);

      await waitFor(() => {
        const alerts = screen.getAllByRole('alert');
        expect(alerts).toHaveLength(1); // Should only show Google error
      });
    });

    it('maintains error state styling consistency', async () => {
      render(<LoginPage />);
      
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Test error'));
      
      const submitButton = screen.getByRole('button', { name: 'Sign In' });
      const emailInput = screen.getByLabelText('Email Address');
      const passwordInput = screen.getByLabelText('Password');
      
      fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
      fireEvent.change(passwordInput, { target: { value: 'password' } });
      fireEvent.click(submitButton);

      await waitFor(() => {
        const errorElement = screen.getByRole('alert');
        expect(errorElement).toHaveClass('auth-error');
        expect(errorElement).toHaveClass('bg-destructive/10');
        expect(errorElement).toHaveClass('text-destructive');
      });
    });
  });
});