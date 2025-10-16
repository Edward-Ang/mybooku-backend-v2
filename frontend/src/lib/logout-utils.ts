/**
 * Comprehensive logout utilities for handling different authentication providers
 */

import { logoutUser, clearAuthData, isGoogleAuthenticatedUser } from './auth';

export interface LogoutOptions {
  showToast?: boolean;
  redirectTo?: string;
  force?: boolean; // Force logout even if backend fails
}

export interface LogoutResult {
  success: boolean;
  wasGoogleAuth: boolean;
  backendLogoutSuccess: boolean;
  error?: string;
}

/**
 * Performs a complete logout handling both local and Google auth
 */
export async function performLogout(options: LogoutOptions = {}): Promise<LogoutResult> {
  const { force = true } = options;
  
  const wasGoogleAuth = isGoogleAuthenticatedUser();
  let backendLogoutSuccess = false;
  let error: string | undefined;

  try {
    // Attempt backend logout
    await logoutUser();
    backendLogoutSuccess = true;
  } catch (err) {
    error = err instanceof Error ? err.message : 'Backend logout failed';
    console.error('Backend logout failed:', err);
    
    // If not forcing logout and backend fails, return error
    if (!force) {
      return {
        success: false,
        wasGoogleAuth,
        backendLogoutSuccess: false,
        error,
      };
    }
  }

  // Always clear local auth data (even if backend logout failed)
  clearAuthData();

  return {
    success: true,
    wasGoogleAuth,
    backendLogoutSuccess,
    error: backendLogoutSuccess ? undefined : error,
  };
}

/**
 * Handles logout with proper Google OAuth cleanup
 */
export async function logoutWithGoogleCleanup(): Promise<LogoutResult> {
  const wasGoogleAuth = isGoogleAuthenticatedUser();
  
  // If user was authenticated via Google, perform additional cleanup
  if (wasGoogleAuth && typeof window !== 'undefined') {
    try {
      // Disconnect from Google Sign-In if available
      if ((window as any).google?.accounts?.id) {
        (window as any).google.accounts.id.disableAutoSelect();
      }
      
      // Clear any Google-specific cookies or state
      // Note: We can't revoke Google tokens from client-side without refresh token
      // This should be handled by the backend
      
    } catch (error) {
      console.warn('Failed to cleanup Google auth state:', error);
    }
  }

  return performLogout({ force: true });
}

/**
 * Emergency logout - clears all local state without backend call
 * Use this when backend is unavailable or user needs immediate logout
 */
export function emergencyLogout(): LogoutResult {
  const wasGoogleAuth = isGoogleAuthenticatedUser();
  
  // Clear all local auth data
  clearAuthData();
  
  // Additional cleanup for Google auth
  if (wasGoogleAuth && typeof window !== 'undefined') {
    try {
      if ((window as any).google?.accounts?.id) {
        (window as any).google.accounts.id.disableAutoSelect();
      }
    } catch (error) {
      console.warn('Failed to cleanup Google auth state during emergency logout:', error);
    }
  }

  return {
    success: true,
    wasGoogleAuth,
    backendLogoutSuccess: false,
    error: 'Emergency logout - backend not contacted',
  };
}

/**
 * Gets appropriate logout message based on auth provider and result
 */
export function getLogoutMessage(result: LogoutResult): string {
  if (!result.success) {
    return `Logout failed: ${result.error}`;
  }

  if (result.wasGoogleAuth) {
    if (result.backendLogoutSuccess) {
      return 'Signed out successfully from Google and MyBooku';
    } else {
      return 'Signed out from Google (server logout failed)';
    }
  } else {
    if (result.backendLogoutSuccess) {
      return 'Logged out successfully';
    } else {
      return 'Logged out locally (server logout failed)';
    }
  }
}

/**
 * Validates logout state - ensures all auth data is cleared
 */
export function validateLogoutState(): {
  isClean: boolean;
  remainingData: string[];
} {
  const remainingData: string[] = [];
  
  if (typeof window === 'undefined') {
    return { isClean: true, remainingData: [] };
  }

  // Check localStorage
  if (localStorage.getItem('access_token')) {
    remainingData.push('localStorage: access_token');
  }
  if (localStorage.getItem('user')) {
    remainingData.push('localStorage: user');
  }

  // Check sessionStorage
  if (sessionStorage.getItem('oauth_state')) {
    remainingData.push('sessionStorage: oauth_state');
  }
  if (sessionStorage.getItem('google_auth_mode')) {
    remainingData.push('sessionStorage: google_auth_mode');
  }

  // Check cookies (basic check)
  if (document.cookie.includes('access_token=')) {
    remainingData.push('cookies: access_token');
  }

  return {
    isClean: remainingData.length === 0,
    remainingData,
  };
}