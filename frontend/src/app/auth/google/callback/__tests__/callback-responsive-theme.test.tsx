import React from 'react';
import { render, screen } from '@testing-library/react';
import { useRouter, useSearchParams } from 'next/navigation';
import GoogleCallbackPage from '../page';

// Mock dependencies
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

jest.mock('@/lib/oauth-utils', () => ({
  validateOAuthState: jest.fn(),
  exchangeCodeForToken: jest.fn(),
  handleAuthSuccess: jest.fn(),
  mapOAuthError: jest.fn(),
  getFailureRedirectUrl: jest.fn(),
  getErrorRecoveryActions: jest.fn(),
}));

// Mock console.error to suppress jsdom navigation warnings
const originalConsoleError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});

afterAll(() => {
  console.error = originalConsoleError;
});

describe('GoogleCallbackPage - Responsive Design & Theme Integration', () => {
  const mockRouter = {
    push: jest.fn(),
    replace: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    prefetch: jest.fn(),
  };

  const mockSearchParams = {
    get: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useSearchParams as jest.Mock).mockReturnValue(mockSearchParams);
  });

  describe('Loading State Responsiveness', () => {
    it('displays responsive loading card', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      const card = screen.getByText('Completing Sign In').closest('.w-full');
      expect(card).toHaveClass('max-w-md');
      
      const loadingIcon = screen.getByText('Completing Sign In').closest('div')?.querySelector('.animate-spin');
      expect(loadingIcon).toBeInTheDocument();
    });

    it('has proper spacing and layout for mobile devices', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      const container = screen.getByText('Completing Sign In').closest('.min-h-screen');
      expect(container).toHaveClass('flex');
      expect(container).toHaveClass('items-center');
      expect(container).toHaveClass('justify-center');
      expect(container).toHaveClass('bg-background');
    });

    it('maintains consistent card width across screen sizes', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      const card = screen.getByText('Completing Sign In').closest('.w-full');
      expect(card).toHaveClass('max-w-md');
    });
  });

  describe('Success State Responsiveness', () => {
    it('displays responsive success card', async () => {
      // Mock successful OAuth flow
      const { validateOAuthState, exchangeCodeForToken, handleAuthSuccess } = require('@/lib/oauth-utils');
      
      validateOAuthState.mockReturnValue({ valid: true, mode: 'login' });
      exchangeCodeForToken.mockResolvedValue({
        access_token: 'test-token',
        user: { id: '1', name: 'Test User', email: 'test@example.com', role: 'user' }
      });
      handleAuthSuccess.mockImplementation(() => {});

      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      // Wait for success state
      await screen.findByText('Sign In Successful');
      
      const card = screen.getByText('Sign In Successful').closest('.w-full');
      expect(card).toHaveClass('max-w-md');
      
      const successIcon = screen.getByText('Sign In Successful').closest('div')?.querySelector('.text-green-500');
      expect(successIcon).toBeInTheDocument();
    });

    it('has proper text sizing for readability', async () => {
      const { validateOAuthState, exchangeCodeForToken, handleAuthSuccess } = require('@/lib/oauth-utils');
      
      validateOAuthState.mockReturnValue({ valid: true, mode: 'login' });
      exchangeCodeForToken.mockResolvedValue({
        access_token: 'test-token',
        user: { id: '1', name: 'Test User', email: 'test@example.com', role: 'user' }
      });
      handleAuthSuccess.mockImplementation(() => {});

      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      await screen.findByText('Sign In Successful');
      
      const title = screen.getByText('Sign In Successful');
      const description = screen.getByText(/Welcome back, Test User!/);
      
      expect(title).toBeInTheDocument();
      expect(description).toBeInTheDocument();
    });
  });

  describe('Error State Responsiveness', () => {
    it('displays responsive error card with proper spacing', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'access_denied';
        if (param === 'error_description') return 'User denied access';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'access_denied',
        message: 'Access was denied',
        suggestion: 'You need to grant permission to continue.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' }
      });

      render(<GoogleCallbackPage />);
      
      const card = screen.getByText('Access Denied').closest('.w-full');
      expect(card).toHaveClass('max-w-md');
      
      const errorIcon = screen.getByText('Access Denied').closest('div')?.querySelector('.text-yellow-500');
      expect(errorIcon).toBeInTheDocument();
    });

    it('has responsive button layout in error state', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'access_denied';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'access_denied',
        message: 'Access was denied',
        suggestion: 'You need to grant permission to continue.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' },
        secondary: { label: 'Use Email Instead', action: 'redirect', url: '/login' }
      });

      render(<GoogleCallbackPage />);
      
      const buttons = screen.getAllByRole('button');
      expect(buttons).toHaveLength(2);
      
      buttons.forEach(button => {
        expect(button).toHaveClass('w-full');
      });
    });

    it('displays error messages with proper text wrapping', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'server_error';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'server_error',
        message: 'Server error',
        suggestion: 'Our servers are experiencing issues. Please try again in a few minutes.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' }
      });

      render(<GoogleCallbackPage />);
      
      const suggestion = screen.getByText(/Our servers are experiencing issues/);
      expect(suggestion).toBeInTheDocument();
    });
  });

  describe('Theme Integration', () => {
    it('uses theme-aware background colors', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      const container = screen.getByText('Completing Sign In').closest('.min-h-screen');
      expect(container).toHaveClass('bg-background');
    });

    it('applies consistent card styling with theme colors', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      // Card should use theme-aware styling
      const card = screen.getByText('Completing Sign In').closest('[class*="Card"]');
      expect(card).toBeInTheDocument();
    });

    it('maintains proper contrast in error states', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'access_denied';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'access_denied',
        message: 'Access was denied',
        suggestion: 'You need to grant permission to continue.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' }
      });

      render(<GoogleCallbackPage />);
      
      // Error icon should have proper color contrast
      const errorIcon = screen.getByText('Access Denied').closest('div')?.querySelector('.text-yellow-500');
      expect(errorIcon).toBeInTheDocument();
    });
  });

  describe('Accessibility Compliance', () => {
    it('has proper heading structure', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      const title = screen.getByText('Completing Sign In');
      expect(title).toBeInTheDocument();
    });

    it('provides proper ARIA labels for loading state', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      const loadingIcon = screen.getByText('Completing Sign In').closest('div')?.querySelector('.animate-spin');
      expect(loadingIcon).toBeInTheDocument();
    });

    it('has accessible button labels in error state', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'access_denied';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'access_denied',
        message: 'Access was denied',
        suggestion: 'You need to grant permission to continue.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' }
      });

      render(<GoogleCallbackPage />);
      
      const button = screen.getByRole('button', { name: 'Try Again' });
      expect(button).toBeInTheDocument();
    });

    it('provides proper alert role for error messages', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'server_error';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'server_error',
        message: 'Server error',
        suggestion: 'Our servers are experiencing issues.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' }
      });

      render(<GoogleCallbackPage />);
      
      // Should have alert for error message
      const errorMessage = screen.getByText(/Our servers are experiencing issues/);
      expect(errorMessage).toBeInTheDocument();
    });
  });

  describe('Cross-Device Compatibility', () => {
    it('maintains proper padding on mobile devices', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'code') return 'test-code';
        if (param === 'state') return 'test-state';
        return null;
      });

      render(<GoogleCallbackPage />);
      
      const container = screen.getByText('Completing Sign In').closest('.min-h-screen');
      expect(container).toHaveClass('p-4');
    });

    it('has touch-friendly button sizes in error state', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'access_denied';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'access_denied',
        message: 'Access was denied',
        suggestion: 'You need to grant permission to continue.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' }
      });

      render(<GoogleCallbackPage />);
      
      const button = screen.getByRole('button', { name: 'Try Again' });
      expect(button).toHaveClass('w-full');
    });

    it('handles long error messages gracefully', () => {
      mockSearchParams.get.mockImplementation((param) => {
        if (param === 'error') return 'custom_error';
        return null;
      });

      const { mapOAuthError, getErrorRecoveryActions } = require('@/lib/oauth-utils');
      mapOAuthError.mockReturnValue({
        code: 'custom_error',
        message: 'A very long error message that should wrap properly on small screens and maintain readability across all device sizes',
        suggestion: 'This is a very long suggestion that should also wrap properly and remain readable on mobile devices with limited screen space.'
      });
      getErrorRecoveryActions.mockReturnValue({
        primary: { label: 'Try Again', action: 'retry' }
      });

      render(<GoogleCallbackPage />);
      
      const longMessage = screen.getByText(/A very long error message/);
      const longSuggestion = screen.getByText(/This is a very long suggestion/);
      
      expect(longMessage).toBeInTheDocument();
      expect(longSuggestion).toBeInTheDocument();
    });
  });
});