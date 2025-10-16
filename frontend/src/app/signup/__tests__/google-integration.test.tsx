import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import SignupPage from '../page';
import { useCustomTheme } from '@/contexts/theme-context';

// Mock dependencies
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: jest.fn(),
}));

// Create a flexible mock for GoogleAuthButton
const mockGoogleAuthButton = jest.fn();

jest.mock('@/components/google-auth-button', () => ({
  GoogleAuthButton: (props: any) => mockGoogleAuthButton(props),
}));

// Mock fetch globally
global.fetch = jest.fn();

const mockPush = jest.fn();
const mockReplace = jest.fn();

describe('SignupPage Google Integration', () => {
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

    // Mock document.cookie
    Object.defineProperty(document, 'cookie', {
      writable: true,
      value: '',
    });

    // Default GoogleAuthButton mock
    mockGoogleAuthButton.mockImplementation(({ mode, onSuccess, disabled, 'data-testid': testId }: any) => (
      <button
        data-testid={testId}
        disabled={disabled}
        onClick={() => {
          if (mode === 'signup') {
            onSuccess?.({
              id: 'google-user-123',
              name: 'John Doe',
              email: 'john@example.com',
              role: 'owner'
            });
          }
        }}
      >
        {mode === 'signup' ? 'Sign up with Google' : 'Sign in with Google'}
      </button>
    ));
  });

  it('renders Google signup button', () => {
    render(<SignupPage />);
    
    expect(screen.getByTestId('google-signup-button')).toBeInTheDocument();
    expect(screen.getByText('Sign up with Google')).toBeInTheDocument();
  });

  it('shows visual separator between Google and email signup', () => {
    render(<SignupPage />);
    
    expect(screen.getByText('Or create account with email')).toBeInTheDocument();
  });

  it('handles successful Google signup', async () => {
    render(<SignupPage />);
    
    const googleButton = screen.getByTestId('google-signup-button');
    fireEvent.click(googleButton);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/dashboard/businesses');
    });

    expect(window.localStorage.setItem).toHaveBeenCalledWith(
      'user',
      JSON.stringify({
        id: 'google-user-123',
        name: 'John Doe',
        email: 'john@example.com',
        role: 'owner'
      })
    );
  });

  it('disables Google button when form is loading', () => {
    render(<SignupPage />);
    
    // Fill form and submit to trigger loading state
    const nameInput = screen.getByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const submitButton = screen.getByRole('button', { name: /create account/i });

    fireEvent.change(nameInput, { target: { value: 'John Doe' } });
    fireEvent.change(emailInput, { target: { value: 'john@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });

    // Mock a pending fetch request
    (global.fetch as jest.Mock).mockImplementation(() => new Promise(() => {}));

    fireEvent.click(submitButton);

    const googleButton = screen.getByTestId('google-signup-button');
    expect(googleButton).toBeDisabled();
  });

  it('maintains existing signup functionality', () => {
    render(<SignupPage />);
    
    // Check that all original form elements are present
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
    expect(screen.getByText(/already have an account/i)).toBeInTheDocument();
  });

  it('shows account conflict error with helpful link', () => {
    // Mock GoogleAuthButton to trigger error
    mockGoogleAuthButton.mockImplementation(({ onError, 'data-testid': testId }: any) => (
      <button
        data-testid={testId}
        onClick={() => onError('This Google account is already registered. Please try signing in instead.')}
      >
        Sign up with Google
      </button>
    ));

    render(<SignupPage />);
    
    const googleButton = screen.getByTestId('google-signup-button');
    fireEvent.click(googleButton);
    
    expect(screen.getByText(/already registered/i)).toBeInTheDocument();
    expect(screen.getByText('Go to sign in page')).toBeInTheDocument();
  });

  it('clears Google errors when regular form is submitted', async () => {
    // Mock GoogleAuthButton to trigger error
    mockGoogleAuthButton.mockImplementation(({ onError, 'data-testid': testId }: any) => (
      <button
        data-testid={testId}
        onClick={() => onError('Google signup failed')}
      >
        Sign up with Google
      </button>
    ));

    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'token123',
        user: { id: '1', name: 'John', email: 'john@example.com', role: 'owner' }
      }),
    });

    render(<SignupPage />);
    
    // First trigger Google error
    const googleButton = screen.getByTestId('google-signup-button');
    fireEvent.click(googleButton);
    expect(screen.getByText('Google signup failed')).toBeInTheDocument();

    // Then submit regular form
    const nameInput = screen.getByLabelText(/full name/i);
    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const submitButton = screen.getByRole('button', { name: /create account/i });

    fireEvent.change(nameInput, { target: { value: 'John Doe' } });
    fireEvent.change(emailInput, { target: { value: 'john@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(screen.queryByText('Google signup failed')).not.toBeInTheDocument();
    });
  });

  it('redirects different user roles correctly after Google signup', async () => {
    const testCases = [
      { role: 'admin', expectedPath: '/admin' },
      { role: 'owner', expectedPath: '/dashboard/businesses' },
      { role: 'staff', expectedPath: '/dashboard' },
      { role: 'customer', expectedPath: '/dashboard' },
    ];

    for (const { role, expectedPath } of testCases) {
      // Clear mocks for each iteration
      mockPush.mockClear();
      mockReplace.mockClear();

      // Mock GoogleAuthButton to return specific role
      mockGoogleAuthButton.mockImplementation(({ onSuccess, 'data-testid': testId }: any) => (
        <button
          data-testid={testId}
          onClick={() => onSuccess({
            id: 'user-123',
            name: 'Test User',
            email: 'test@example.com',
            role
          })}
        >
          Sign up with Google
        </button>
      ));

      const { unmount } = render(<SignupPage />);
      
      const googleButton = screen.getByTestId('google-signup-button');
      fireEvent.click(googleButton);

      await waitFor(() => {
        expect(mockReplace).toHaveBeenCalledWith(expectedPath);
      });

      unmount();
    }
  });
});