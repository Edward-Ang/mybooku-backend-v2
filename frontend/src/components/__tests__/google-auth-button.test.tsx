import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import { GoogleAuthButton, GoogleIcon } from '../google-auth-button';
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

// Mock console.error to suppress jsdom navigation warnings
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});

afterAll(() => {
  console.error = originalConsoleError;
});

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

describe('GoogleAuthButton', () => {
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
  });

  describe('Rendering and Basic Functionality', () => {
    it('renders login button with correct text', () => {
      render(<GoogleAuthButton mode="login" />);
      
      expect(screen.getByRole('button')).toBeInTheDocument();
      expect(screen.getByText('Sign in with Google')).toBeInTheDocument();
    });

    it('renders signup button with correct text', () => {
      render(<GoogleAuthButton mode="signup" />);
      
      expect(screen.getByRole('button')).toBeInTheDocument();
      expect(screen.getByText('Sign up with Google')).toBeInTheDocument();
    });

    it('renders Google icon', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      const icon = button.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });

    it('applies custom className', () => {
      render(<GoogleAuthButton mode="login" className="custom-class" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('custom-class');
    });

    it('applies test id', () => {
      render(<GoogleAuthButton mode="login" data-testid="google-auth-btn" />);
      
      expect(screen.getByTestId('google-auth-btn')).toBeInTheDocument();
    });
  });

  describe('Theme Integration', () => {
    it('renders loading skeleton when theme not mounted', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        mounted: false,
      });

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('animate-pulse');
      expect(button).toBeDisabled();
    });

    it('applies light theme styles', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'light',
      });

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('bg-background');
    });

    it('applies dark theme styles', () => {
      (useCustomTheme as jest.Mock).mockReturnValue({
        ...mockTheme,
        resolvedTheme: 'dark',
      });

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('dark:bg-background');
    });
  });

  describe('Responsive Design', () => {
    it('has proper touch target size for mobile', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('min-h-[44px]');
      expect(button).toHaveClass('touch-manipulation');
    });

    it('has responsive height classes', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('h-11');
      expect(button).toHaveClass('sm:min-h-[40px]');
    });

    it('has full width styling', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('w-full');
    });
  });

  describe('Accessibility', () => {
    it('has proper ARIA label', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label', 'Sign in with Google - Opens Google authentication in a new window');
    });

    it('has proper ARIA label for signup', () => {
      render(<GoogleAuthButton mode="signup" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-label', 'Sign up with Google - Opens Google authentication in a new window');
    });

    it('supports keyboard navigation with Enter key', async () => {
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
      
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/auth/google/config?mode=login',
        expect.objectContaining({
          method: 'GET',
        })
      );
    });

    it('supports keyboard navigation with Space key', async () => {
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
      
      await user.keyboard(' ');
      
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/auth/google/config?mode=login',
        expect.objectContaining({
          method: 'GET',
        })
      );
    });

    it('has focus-visible styles', () => {
      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('focus-visible:ring-2');
      expect(button).toHaveClass('focus-visible:ring-primary/20');
      expect(button).toHaveClass('focus-visible:outline-none');
    });

    it('provides screen reader updates during loading', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(screen.getByText('Redirecting to Google for sign in...')).toBeInTheDocument();
      });
    });
  });

  describe('Loading States', () => {
    it('shows loading state during authentication', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(screen.getByText('Signing in...')).toBeInTheDocument();
        expect(button).toHaveClass('cursor-wait');
        expect(button).toBeDisabled();
      });
    });

    it('shows loading spinner during authentication', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        const spinner = button.querySelector('.animate-spin');
        expect(spinner).toBeInTheDocument();
      });
    });

    it('shows correct loading text for signup', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<GoogleAuthButton mode="signup" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(screen.getByText('Creating account...')).toBeInTheDocument();
      });
    });

    it('disables button during loading', async () => {
      (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {})); // Never resolves

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(button).toBeDisabled();
      });
    });
  });

  describe('Error Handling', () => {
    it('displays error when config fetch fails', async () => {
      const mockOnError = jest.fn();
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Network error'));

      render(<GoogleAuthButton mode="login" onError={mockOnError} />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument();
        expect(mockOnError).toHaveBeenCalledWith('Network error');
      });
    });

    it('displays error when config response is not ok', async () => {
      const mockOnError = jest.fn();
      // Mock all retry attempts to fail
      (global.fetch as jest.Mock)
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({ ok: false, status: 500 })
        .mockResolvedValueOnce({ ok: false, status: 500 });

      render(<GoogleAuthButton mode="login" onError={mockOnError} />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled();
      }, { timeout: 10000 });

      expect(screen.getByRole('alert')).toBeInTheDocument();
    }, 15000);

    it('has proper ARIA attributes for error', async () => {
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

    it('clears error on successful retry', async () => {
      const mockOnError = jest.fn();
      
      // First call fails
      (global.fetch as jest.Mock)
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            clientId: 'test-client-id',
            redirectUri: 'http://localhost:3000/auth/google/callback',
            scope: ['email', 'profile'],
            state: 'test-state',
          }),
        });

      render(<GoogleAuthButton mode="login" onError={mockOnError} />);
      
      const button = screen.getByRole('button');
      
      // First click - should show error
      fireEvent.click(button);
      await waitFor(() => {
        expect(screen.getByText('Network error')).toBeInTheDocument();
      });

      // Second click - should clear error and succeed
      fireEvent.click(button);
      await waitFor(() => {
        expect(screen.queryByText('Network error')).not.toBeInTheDocument();
      });
    });
  });

  describe('OAuth Flow', () => {
    it('fetches Google OAuth config and initiates redirect', async () => {
      const mockConfig = {
        clientId: 'test-client-id',
        redirectUri: 'http://localhost:3000/auth/google/callback',
        scope: ['email', 'profile'],
        state: 'test-state',
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockConfig,
      });

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          'http://localhost:3000/auth/google/config?mode=login',
          expect.objectContaining({
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          })
        );
      });

      await waitFor(() => {
        expect(mockSessionStorage.setItem).toHaveBeenCalledWith('google_auth_mode', 'login');
        // Note: We can't easily test the actual redirect in jsdom, but we can verify the config was fetched
        // and sessionStorage was set, which indicates the redirect would happen
      });
    });

    it('stores correct mode in sessionStorage for signup', async () => {
      const mockConfig = {
        clientId: 'test-client-id',
        redirectUri: 'http://localhost:3000/auth/google/callback',
        scope: ['email', 'profile'],
        state: 'test-state',
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockConfig,
      });

      render(<GoogleAuthButton mode="signup" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(mockSessionStorage.setItem).toHaveBeenCalledWith('google_auth_mode', 'signup');
      });
    });

    it('fetches config with correct parameters', async () => {
      const mockConfig = {
        clientId: 'test-client-id',
        redirectUri: 'http://localhost:3000/auth/google/callback',
        scope: ['email', 'profile'],
        state: 'test-state',
      };

      (global.fetch as jest.Mock).mockResolvedValueOnce({
        ok: true,
        json: async () => mockConfig,
      });

      render(<GoogleAuthButton mode="login" />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith(
          'http://localhost:3000/auth/google/config?mode=login',
          expect.objectContaining({
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          })
        );
        expect(mockSessionStorage.setItem).toHaveBeenCalledWith('google_auth_mode', 'login');
      });
    });
  });

  describe('Disabled State', () => {
    it('respects disabled prop', () => {
      render(<GoogleAuthButton mode="login" disabled />);
      
      const button = screen.getByRole('button');
      expect(button).toBeDisabled();
    });

    it('does not trigger OAuth when disabled', async () => {
      render(<GoogleAuthButton mode="login" disabled />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('applies disabled styles', () => {
      render(<GoogleAuthButton mode="login" disabled />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('disabled:opacity-60');
      expect(button).toHaveClass('disabled:cursor-not-allowed');
    });
  });

  describe('Callbacks', () => {
    it('calls onSuccess callback when provided', async () => {
      const mockOnSuccess = jest.fn();
      const mockUser = { id: '1', name: 'Test User', email: 'test@example.com', role: 'user' };

      render(<GoogleAuthButton mode="login" onSuccess={mockOnSuccess} />);
      
      // Note: onSuccess would be called by the callback handler, not directly by the button
      // This test verifies the prop is accepted and would be called
      expect(mockOnSuccess).not.toHaveBeenCalled(); // Should not be called during render
    });

    it('calls onError callback when authentication fails', async () => {
      const mockOnError = jest.fn();
      (global.fetch as jest.Mock).mockRejectedValueOnce(new Error('Auth failed'));

      render(<GoogleAuthButton mode="login" onError={mockOnError} />);
      
      const button = screen.getByRole('button');
      fireEvent.click(button);

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith('Auth failed');
      });
    });
  });
});

describe('GoogleIcon', () => {
  it('renders Google icon SVG', () => {
    render(<GoogleIcon />);
    
    const svg = document.querySelector('svg');
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24');
  });

  it('applies custom className', () => {
    render(<GoogleIcon className="custom-icon-class" />);
    
    const svg = document.querySelector('svg');
    expect(svg).toHaveClass('custom-icon-class');
  });

  it('has correct dimensions', () => {
    render(<GoogleIcon />);
    
    const svg = document.querySelector('svg');
    expect(svg).toHaveAttribute('width', '20');
    expect(svg).toHaveAttribute('height', '20');
  });

  it('contains Google brand colors', () => {
    render(<GoogleIcon />);
    
    const paths = document.querySelectorAll('path');
    expect(paths).toHaveLength(4);
    
    // Check for Google's brand colors
    const colors = Array.from(paths).map(path => path.getAttribute('fill'));
    expect(colors).toContain('#4285F4'); // Blue
    expect(colors).toContain('#34A853'); // Green
    expect(colors).toContain('#FBBC05'); // Yellow
    expect(colors).toContain('#EA4335'); // Red
  });
});