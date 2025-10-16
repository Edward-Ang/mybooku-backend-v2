import {
  generateOAuthState,
  storeOAuthState,
  validateOAuthState,
  mapOAuthError,
  getFailureRedirectUrl,
  handleAuthSuccess,
} from '../oauth-utils';

// Mock crypto.getRandomValues
Object.defineProperty(global, 'crypto', {
  value: {
    getRandomValues: jest.fn((array) => {
      for (let i = 0; i < array.length; i++) {
        array[i] = Math.floor(Math.random() * 256);
      }
      return array;
    }),
  },
});

// Mock sessionStorage
const mockSessionStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
};

Object.defineProperty(window, 'sessionStorage', {
  value: mockSessionStorage,
});

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
};

Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

describe('OAuth Utils', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('generateOAuthState', () => {
    it('generates a random state string', () => {
      const state1 = generateOAuthState();
      const state2 = generateOAuthState();
      
      expect(state1).toHaveLength(64); // 32 bytes * 2 hex chars
      expect(state2).toHaveLength(64);
      expect(state1).not.toBe(state2);
      expect(state1).toMatch(/^[0-9a-f]+$/);
    });
  });

  describe('storeOAuthState', () => {
    it('stores OAuth state in session storage', () => {
      const state = 'test-state';
      const mode = 'login';
      
      storeOAuthState(state, mode);
      
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith(
        'oauth_state',
        expect.stringContaining('"state":"test-state"')
      );
      expect(mockSessionStorage.setItem).toHaveBeenCalledWith(
        'oauth_state',
        expect.stringContaining('"mode":"login"')
      );
    });
  });

  describe('validateOAuthState', () => {
    it('validates correct state within expiry time', () => {
      const state = 'test-state';
      const stateData = {
        state,
        mode: 'login',
        timestamp: Date.now(),
        expiresAt: Date.now() + 600000, // 10 minutes from now
      };
      
      mockSessionStorage.getItem.mockReturnValue(JSON.stringify(stateData));
      
      const result = validateOAuthState(state);
      
      expect(result.valid).toBe(true);
      expect(result.mode).toBe('login');
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('oauth_state');
    });

    it('rejects expired state', () => {
      const state = 'test-state';
      const stateData = {
        state,
        mode: 'login',
        timestamp: Date.now() - 700000, // 11+ minutes ago
        expiresAt: Date.now() - 100000, // Expired
      };
      
      mockSessionStorage.getItem.mockReturnValue(JSON.stringify(stateData));
      
      const result = validateOAuthState(state);
      
      expect(result.valid).toBe(false);
      expect(result.mode).toBeUndefined();
    });

    it('rejects incorrect state', () => {
      const stateData = {
        state: 'different-state',
        mode: 'login',
        timestamp: Date.now(),
        expiresAt: Date.now() + 600000,
      };
      
      mockSessionStorage.getItem.mockReturnValue(JSON.stringify(stateData));
      
      const result = validateOAuthState('test-state');
      
      expect(result.valid).toBe(false);
    });

    it('handles missing stored state', () => {
      mockSessionStorage.getItem.mockReturnValue(null);
      
      const result = validateOAuthState('test-state');
      
      expect(result.valid).toBe(false);
    });

    it('handles invalid JSON in stored state', () => {
      mockSessionStorage.getItem.mockReturnValue('invalid-json');
      
      const result = validateOAuthState('test-state');
      
      expect(result.valid).toBe(false);
    });
  });

  describe('mapOAuthError', () => {
    it('maps known error codes correctly', () => {
      const error = mapOAuthError('access_denied');
      
      expect(error.code).toBe('access_denied');
      expect(error.message).toBe('Access was denied');
      expect(error.suggestion).toContain('grant permission');
    });

    it('handles unknown error codes', () => {
      const error = mapOAuthError('unknown_error', 'Custom description');
      
      expect(error.code).toBe('unknown_error');
      expect(error.message).toBe('Custom description');
      expect(error.suggestion).toContain('try again');
    });

    it('provides default message for unknown errors without description', () => {
      const error = mapOAuthError('unknown_error');
      
      expect(error.code).toBe('unknown_error');
      expect(error.message).toBe('Unknown error occurred');
    });
  });

  describe('getFailureRedirectUrl', () => {
    it('redirects to login for account conflict', () => {
      const url = getFailureRedirectUrl('409', 'signup');
      expect(url).toBe('/login');
    });

    it('redirects to original page for access denied', () => {
      const loginUrl = getFailureRedirectUrl('access_denied', 'login');
      const signupUrl = getFailureRedirectUrl('access_denied', 'signup');
      
      expect(loginUrl).toBe('/login');
      expect(signupUrl).toBe('/signup');
    });

    it('provides default redirects based on mode', () => {
      const loginUrl = getFailureRedirectUrl('server_error', 'login');
      const signupUrl = getFailureRedirectUrl('server_error', 'signup');
      
      expect(loginUrl).toBe('/login');
      expect(signupUrl).toBe('/signup');
    });

    it('defaults to signup for unknown mode', () => {
      const url = getFailureRedirectUrl('server_error');
      expect(url).toBe('/signup');
    });
  });

  describe('handleAuthSuccess', () => {
    it('stores authentication data in localStorage', () => {
      const authResult = {
        access_token: 'test-token',
        user: {
          id: '1',
          name: 'Test User',
          email: 'test@example.com',
          role: 'owner',
        },
      };
      
      handleAuthSuccess(authResult);
      
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('access_token', 'test-token');
      expect(mockLocalStorage.setItem).toHaveBeenCalledWith('user', JSON.stringify(authResult.user));
      expect(mockSessionStorage.removeItem).toHaveBeenCalledWith('oauth_state');
    });
  });
});