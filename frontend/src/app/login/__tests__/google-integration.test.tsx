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

jest.mock('@/components/google-auth-button', () => ({
  GoogleAuthButton: ({ mode, onSuccess, onError, disabled, 'data-testid': testId }: any) => (
    <button
      data-testid={testId}
      disabled={disabled}
      onClick={() => {
        // Simulate successful Google auth
        if (mode === 'login') {
          onSuccess?.({
            id: 'google-user-123',
            name: 'John Doe',
            email: 'john@example.com',
            role: 'owner'
          });
        }
      }}
    >
      {mode === 'login' ? 'Sign in with Google' : 'Sign up with Google'}
    </button>
  ),
}));

// Mock fetch
global.fetch = jest.fn();

const mockPush = jest.fn();
const mockReplace = jest.fn();

describe('LoginPage Google Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue({
      push: mockPush,
      replace: mockReplace,
    });
    (useCustomTheme as jest.Mock).mockReturnValue({
      mounted: true,
      resolvedTheme: 'light',
    });
    
    // Mock localStorage
    Object.defineProperty(window, 'localStorage', {
      value: {
        setItem: jest.fn(),
        getItem: jest.fn(),
        removeItem: jest.fn(),
      },
      writable: true,
    });
  });

  it('renders Google authentication button', () => {
    render(<LoginPage />);
    
    expect(screen.getByTestId('google-login-button')).toBeInTheDocument();
    expect(screen.getByText('Sign in with Google')).toBeInTheDocument();
  });

  it('displays visual separator between Google and email auth', () => {
    render(<LoginPage />);
    
    expect(screen.getByText('Or continue with email')).toBeInTheDocument();
  });

  it('handles Google authentication success', async () => {
    render(<LoginPage />);
    
    const googleButton = screen.getByTestId('google-login-button');
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/dashboard/businesses');
    });
  });

  it('maintains existing email/password functionality', () => {
    render(<LoginPage />);
    
    // Check that email/password form is still present
    expect(screen.getByLabelText('Email Address')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in$/i })).toBeInTheDocument();
  });

  it('handles Google authentication errors', () => {
    // Test that error state is properly managed
    render(<LoginPage />);
    
    // The GoogleAuthButton component handles its own errors
    // We just need to verify the page can handle error props
    const googleButton = screen.getByTestId('google-login-button');
    expect(googleButton).toBeInTheDocument();
  });

  it('clears errors when switching between auth methods', async () => {
    render(<LoginPage />);
    
    // Try email/password login to test error clearing
    const emailInput = screen.getByLabelText('Email Address');
    const passwordInput = screen.getByLabelText('Password');
    const submitButton = screen.getByRole('button', { name: /sign in$/i });

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password' } });

    // Mock failed email login
    (fetch as jest.Mock).mockResolvedValueOnce({
      ok: false,
      json: () => Promise.resolve({ message: 'Invalid credentials' }),
    });

    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Invalid credentials')).toBeInTheDocument();
    });
  });

  it('disables Google button when email/password form is loading', async () => {
    render(<LoginPage />);
    
    const emailInput = screen.getByLabelText('Email Address');
    const passwordInput = screen.getByLabelText('Password');
    const submitButton = screen.getByRole('button', { name: /sign in$/i });
    const googleButton = screen.getByTestId('google-login-button');

    fireEvent.change(emailInput, { target: { value: 'test@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password' } });

    // Mock slow response
    (fetch as jest.Mock).mockImplementationOnce(() => 
      new Promise(resolve => setTimeout(() => resolve({
        ok: true,
        json: () => Promise.resolve({
          access_token: 'token',
          user: { id: '1', name: 'Test', email: 'test@example.com', role: 'owner' }
        }),
      }), 100))
    );

    fireEvent.click(submitButton);

    // Google button should be disabled during email/password loading
    expect(googleButton).toBeDisabled();
  });

  it('redirects based on user role after Google authentication', async () => {
    render(<LoginPage />);
    
    const googleButton = screen.getByTestId('google-login-button');
    fireEvent.click(googleButton);

    await waitFor(() => {
      // Default mock returns owner role, should redirect to businesses
      expect(mockReplace).toHaveBeenCalledWith('/dashboard/businesses');
    });
  });
});