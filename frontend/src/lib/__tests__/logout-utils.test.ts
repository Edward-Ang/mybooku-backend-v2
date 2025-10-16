/**
 * Tests for logout utilities
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { validateLogoutState, getLogoutMessage, emergencyLogout } from '../logout-utils';
import type { LogoutResult } from '../logout-utils';

// Mock window and localStorage
const mockLocalStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

const mockSessionStorage = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage,
});

Object.defineProperty(document, 'cookie', {
  value: '',
  writable: true,
});

describe('Logout Utils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.cookie = '';
  });

  describe('validateLogoutState', () => {
    it('should return clean state when no auth data exists', () => {
      mockLocalStorage.getItem.mockReturnValue(null);
      mockSessionStorage.getItem.mockReturnValue(null);
      
      const result = validateLogoutState();
      
      expect(result.isClean).toBe(true);
      expect(result.remainingData).toHaveLength(0);
    });

    it('should detect remaining localStorage data', () => {
      mockLocalStorage.getItem.mockImplementation((key) => {
        if (key === 'access_token') return 'some-token';
        if (key === 'user') return '{"id":"123"}';
        return null;
      });
      mockSessionStorage.getItem.mockReturnValue(null);
      
      const result = validateLogoutState();
      
      expect(result.isClean).toBe(false);
      expect(result.remainingData).toContain('localStorage: access_token');
      expect(result.remainingData).toContain('localStorage: user');
    });

    it('should detect remaining sessionStorage data', () => {
      mockLocalStorage.getItem.mockReturnValue(null);
      mockSessionStorage.getItem.mockImplementation((key) => {
        if (key === 'oauth_state') return 'some-state';
        return null;
      });
      
      const result = validateLogoutState();
      
      expect(result.isClean).toBe(false);
      expect(result.remainingData).toContain('sessionStorage: oauth_state');
    });
  });

  describe('getLogoutMessage', () => {
    it('should return success message for local auth', () => {
      const result: LogoutResult = {
        success: true,
        wasGoogleAuth: false,
        backendLogoutSuccess: true,
      };
      
      const message = getLogoutMessage(result);
      expect(message).toBe('Logged out successfully');
    });

    it('should return success message for Google auth', () => {
      const result: LogoutResult = {
        success: true,
        wasGoogleAuth: true,
        backendLogoutSuccess: true,
      };
      
      const message = getLogoutMessage(result);
      expect(message).toBe('Signed out successfully from Google and MyBooku');
    });

    it('should return warning message when backend fails', () => {
      const result: LogoutResult = {
        success: true,
        wasGoogleAuth: false,
        backendLogoutSuccess: false,
      };
      
      const message = getLogoutMessage(result);
      expect(message).toBe('Logged out locally (server logout failed)');
    });

    it('should return error message when logout fails', () => {
      const result: LogoutResult = {
        success: false,
        wasGoogleAuth: false,
        backendLogoutSuccess: false,
        error: 'Network error',
      };
      
      const message = getLogoutMessage(result);
      expect(message).toBe('Logout failed: Network error');
    });
  });

  describe('emergencyLogout', () => {
    it('should clear auth data and return result', () => {
      mockLocalStorage.getItem.mockImplementation((key) => {
        if (key === 'user') return '{"authProvider":"local"}';
        return null;
      });
      
      const result = emergencyLogout();
      
      expect(result.success).toBe(true);
      expect(result.backendLogoutSuccess).toBe(false);
      expect(result.error).toBe('Emergency logout - backend not contacted');
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('access_token');
      expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('user');
    });
  });
});