import { render, screen, waitFor } from '@testing-library/react';
import { useRouter, useSearchParams } from 'next/navigation';
import GoogleCallbackPage from '../page';
import * as oauthUtils from '@/lib/oauth-utils';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

// Mock OAuth utils
jest.mock('@/lib/oauth-utils', () => ({
  validateOAuthState: jest.fn(),
  exchangeCodeForToken: jest.fn(),
  handleAuthSuccess: jest.fn(),
  mapOAuthError: jest.fn(),
  getFailureRedirectUrl: jest.fn(),
}));

const mockRouter = {
  push: jest.fn(),
};

const mockSearchParams = {
  get: jest.fn(),
};

describe('GoogleCallbackPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useSearchParams as jest.Mock).mockReturnValue(mockSearchParams);
  });

  it('shows loading state initially with valid parameters', () => {
    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'code') return 'test-code';
      if (param === 'state') return 'test-state';
      return null;
    });

    (oauthUtils.validateOAuthState as jest.Mock).mockReturnValue({
      valid: true,
      mode: 'login',
    });

    // Mock a delayed response to keep it in loading state
    (oauthUtils.exchangeCodeForToken as jest.Mock).mockImplementation(
      () => new Promise(resolve => setTimeout(resolve, 1000))
    );
    
    render(<GoogleCallbackPage />);
    
    expect(screen.getByText('Completing Sign In')).toBeInTheDocument();
    expect(screen.getByText('Please wait while we verify your Google account...')).toBeInTheDocument();
  });

  it('handles successful authentication', async () => {
    const mockAuthResult = {
      access_token: 'test-token',
      user: {
        id: '1',
        name: 'Test User',
        email: 'test@example.com',
        role: 'owner',
      },
    };

    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'code') return 'test-code';
      if (param === 'state') return 'test-state';
      return null;
    });

    (oauthUtils.validateOAuthState as jest.Mock).mockReturnValue({
      valid: true,
      mode: 'login',
    });

    (oauthUtils.exchangeCodeForToken as jest.Mock).mockResolvedValue(mockAuthResult);

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Sign In Successful')).toBeInTheDocument();
      expect(screen.getByText('Welcome back, Test User! Redirecting to your dashboard...')).toBeInTheDocument();
    });

    expect(oauthUtils.handleAuthSuccess).toHaveBeenCalledWith(mockAuthResult);

    // Should redirect after 2 seconds
    await waitFor(() => {
      expect(mockRouter.push).toHaveBeenCalledWith('/dashboard');
    }, { timeout: 3000 });
  });

  it('handles OAuth error from Google', async () => {
    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'error') return 'access_denied';
      if (param === 'error_description') return 'User denied access';
      return null;
    });

    const mockError = {
      code: 'access_denied',
      message: 'Access was denied',
      suggestion: 'You need to grant permission to continue. Please try signing in again.',
    };

    (oauthUtils.mapOAuthError as jest.Mock).mockReturnValue(mockError);

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Access Denied')).toBeInTheDocument();
      expect(screen.getByText('Access was denied')).toBeInTheDocument();
      expect(screen.getByText('You need to grant permission to continue. Please try signing in again.')).toBeInTheDocument();
    });
  });

  it('handles missing parameters', async () => {
    mockSearchParams.get.mockReturnValue(null);

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Sign In Failed')).toBeInTheDocument();
      expect(screen.getByText('Missing required parameters')).toBeInTheDocument();
    });
  });

  it('handles invalid state', async () => {
    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'code') return 'test-code';
      if (param === 'state') return 'invalid-state';
      return null;
    });

    (oauthUtils.validateOAuthState as jest.Mock).mockReturnValue({
      valid: false,
    });

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Sign In Failed')).toBeInTheDocument();
      expect(screen.getByText('Invalid or expired authentication request')).toBeInTheDocument();
    });
  });

  it('handles backend authentication error', async () => {
    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'code') return 'test-code';
      if (param === 'state') return 'test-state';
      return null;
    });

    (oauthUtils.validateOAuthState as jest.Mock).mockReturnValue({
      valid: true,
      mode: 'login',
    });

    (oauthUtils.exchangeCodeForToken as jest.Mock).mockRejectedValue(
      new Error('409: Account already exists')
    );

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Sign In Failed')).toBeInTheDocument();
      expect(screen.getByText('Account already exists')).toBeInTheDocument();
    });
  });

  it('handles network error', async () => {
    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'code') return 'test-code';
      if (param === 'state') return 'test-state';
      return null;
    });

    (oauthUtils.validateOAuthState as jest.Mock).mockReturnValue({
      valid: true,
      mode: 'login',
    });

    (oauthUtils.exchangeCodeForToken as jest.Mock).mockRejectedValue(
      new Error('Network error')
    );

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Sign In Failed')).toBeInTheDocument();
      expect(screen.getByText('Network error')).toBeInTheDocument();
    });
  });

  it('provides appropriate action buttons for different error types', async () => {
    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'error') return 'access_denied';
      return null;
    });

    const mockError = {
      code: 'access_denied',
      message: 'Access was denied',
      suggestion: 'You need to grant permission to continue.',
    };

    (oauthUtils.mapOAuthError as jest.Mock).mockReturnValue(mockError);
    (oauthUtils.getFailureRedirectUrl as jest.Mock).mockReturnValue('/login');

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Try Again')).toBeInTheDocument();
      expect(screen.getByText('Sign In with Email')).toBeInTheDocument();
    });
  });

  it('handles account conflict error with appropriate buttons', async () => {
    mockSearchParams.get.mockImplementation((param) => {
      if (param === 'code') return 'test-code';
      if (param === 'state') return 'test-state';
      return null;
    });

    (oauthUtils.validateOAuthState as jest.Mock).mockReturnValue({
      valid: true,
      mode: 'signup',
    });

    (oauthUtils.exchangeCodeForToken as jest.Mock).mockRejectedValue(
      new Error('409: Account already exists')
    );

    render(<GoogleCallbackPage />);

    await waitFor(() => {
      expect(screen.getByText('Go to Sign In')).toBeInTheDocument();
      expect(screen.getByText('Try Different Account')).toBeInTheDocument();
    });
  });
});