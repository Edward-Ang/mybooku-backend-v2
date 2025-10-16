import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter } from 'next/navigation';
import { GoogleAuthButton } from '@/components/auth/google-auth-button';
import GoogleCallbackPage from '../page';

// Mock Next.js navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
  useSearchParams: jest.fn(),
}));

// Mock theme context
jest.mock('@/contexts/theme-context', () => ({
  useCustomTheme: () => ({
    mounted: true,
    resolvedTheme: 'light',
  }),
}));

// Mock fetch for Google OAuth config
global.fetch = jest.fn();

const mockRouter = {
  push: jest.fn(),
};

describe('Google Auth Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    
    // Mock successful OAuth config response
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({
        clientId: 'test-client-id',
        redirectUri: 'http://localhost:3000/auth/google/callback',
        scope: ['email', 'profile'],
        state: 'test-state-123',
      }),
    });

    // Mock window.location.href properly for jsdom
    Object.defineProperty(window, 'location', {
      value: {
        href: 'http://localhost:3000',
      },
      writable: true,
    });
  });

  afterEach(() => {
    // Clean up sessionStorage
    sessionStorage.clear();
  });

  it('integrates GoogleAuthButton with callback page flow', async () => {
    // 1. Render GoogleAuthButton and simulate click
    render(<GoogleAuthButton mode="login" />);
    
    const button = screen.getByRole('button', { name: /sign in with google/i });
    expect(button).toBeInTheDocument();

    // 2. Click the button to initiate OAuth
    fireEvent.click(button);

    // 3. Verify OAuth config was fetched
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:3000/auth/google/config',
        expect.objectContaining({
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        })
      );
    });

    // 4. Verify mode was stored in sessionStorage
    expect(sessionStorage.getItem('google_auth_mode')).toBe('login');

    // 5. Verify redirect URL was set (in real scenario, this would redirect to Google)
    await waitFor(() => {
      expect(window.location.href).toContain('https://accounts.google.com/o/oauth2/v2/auth');
      expect(window.location.href).toContain('client_id=test-client-id');
      expect(window.location.href).toContain('state=test-state-123');
      expect(window.location.href).toContain('redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fauth%2Fgoogle%2Fcallback');
    });
  });

  it('handles signup mode correctly', async () => {
    render(<GoogleAuthButton mode="signup" />);
    
    const button = screen.getByRole('button', { name: /sign up with google/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(sessionStorage.getItem('google_auth_mode')).toBe('signup');
    });
  });

  it('handles OAuth config fetch error', async () => {
    // Mock fetch error
    (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'));

    render(<GoogleAuthButton mode="login" onError={jest.fn()} />);
    
    const button = screen.getByRole('button', { name: /sign in with google/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/failed to initiate google authentication/i)).toBeInTheDocument();
    });
  });

  it('handles OAuth config response error', async () => {
    // Mock failed response
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 500,
    });

    render(<GoogleAuthButton mode="login" onError={jest.fn()} />);
    
    const button = screen.getByRole('button', { name: /sign in with google/i });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText(/failed to get google oauth configuration/i)).toBeInTheDocument();
    });
  });
});