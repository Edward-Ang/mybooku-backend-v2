/**
 * OAuth utility functions for handling Google authentication flow
 */

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

export interface OAuthConfig {
  clientId: string;
  redirectUri: string;
  scope: string[];
  state: string;
}

export interface OAuthError {
  code: string;
  message: string;
  suggestion?: string;
}

/**
 * Generates a secure random state parameter for OAuth
 */
export function generateOAuthState(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Stores OAuth state in session storage for validation
 */
export function storeOAuthState(state: string, mode: 'login' | 'signup'): void {
  if (typeof window === 'undefined') return;
  
  const stateData = {
    state,
    mode,
    timestamp: Date.now(),
    expiresAt: Date.now() + (10 * 60 * 1000), // 10 minutes
  };
  
  sessionStorage.setItem('oauth_state', JSON.stringify(stateData));
  // Also store mode separately for compatibility with existing GoogleAuthButton
  sessionStorage.setItem('google_auth_mode', mode);
}

/**
 * Validates OAuth state parameter
 */
export function validateOAuthState(state: string): { valid: boolean; mode?: 'login' | 'signup' } {
  if (typeof window === 'undefined') return { valid: false };
  
  try {
    // First try to get state from our structured storage
    const storedData = sessionStorage.getItem('oauth_state');
    if (storedData) {
      const stateData = JSON.parse(storedData);
      
      // Check if state matches and hasn't expired
      if (stateData.state === state && Date.now() < stateData.expiresAt) {
        // Clean up stored state
        sessionStorage.removeItem('oauth_state');
        sessionStorage.removeItem('google_auth_mode');
        return { valid: true, mode: stateData.mode };
      }
    }
    
    // Fallback: check for mode stored by existing GoogleAuthButton
    const mode = sessionStorage.getItem('google_auth_mode') as 'login' | 'signup' | null;
    if (mode) {
      // Clean up
      sessionStorage.removeItem('google_auth_mode');
      // For existing implementation, we assume state is valid if mode exists
      return { valid: true, mode };
    }
    
    return { valid: false };
  } catch (error) {
    console.error('Error validating OAuth state:', error);
    return { valid: false };
  }
}

/**
 * Fetches Google OAuth configuration from backend
 */
export async function getGoogleOAuthConfig(): Promise<OAuthConfig> {
  const response = await fetch(`${API_URL}/auth/google/config`);
  
  if (!response.ok) {
    throw new Error('Failed to fetch OAuth configuration');
  }
  
  return response.json();
}

/**
 * Initiates Google OAuth flow
 */
export async function initiateGoogleOAuth(mode: 'login' | 'signup'): Promise<void> {
  try {
    const config = await getGoogleOAuthConfig();
    
    // Store state for validation
    storeOAuthState(config.state, mode);
    
    // Build OAuth URL
    const params = new URLSearchParams({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: 'code',
      scope: config.scope.join(' '),
      state: config.state,
      access_type: 'offline',
      prompt: 'consent',
    });
    
    const oauthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    
    // Redirect to Google OAuth
    window.location.href = oauthUrl;
  } catch (error) {
    console.error('Error initiating OAuth:', error);
    throw new Error('Failed to start Google authentication');
  }
}

/**
 * Exchanges authorization code for access token with retry logic
 */
export async function exchangeCodeForToken(code: string, state: string): Promise<{
  access_token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}> {
  const maxRetries = 3;
  let lastError: any;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(`${API_URL}/auth/google`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ code, state }),
      });
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        // Check if error is retryable
        if (errorData.canRetry && attempt < maxRetries) {
          const retryDelay = (errorData.retryAfter || 5) * 1000;
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          continue;
        }
        
        // Create structured error for non-retryable errors
        const error = new Error(errorData.message || 'Authentication failed');
        (error as any).code = errorData.error || 'AUTH_FAILED';
        (error as any).statusCode = response.status;
        (error as any).details = errorData.details;
        (error as any).canRetry = errorData.canRetry || false;
        (error as any).suggestedAction = errorData.suggestedAction;
        (error as any).alternativeAuth = errorData.alternativeAuth;
        throw error;
      }
      
      return response.json();
    } catch (error) {
      lastError = error;
      
      // Don't retry for non-network errors
      if (error instanceof TypeError && error.message.includes('fetch')) {
        // Network error - retry with exponential backoff
        if (attempt < maxRetries) {
          const retryDelay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          continue;
        }
      } else {
        // Non-network error - don't retry
        throw error;
      }
    }
  }
  
  // All retries exhausted
  const networkError = new Error('Network error: Unable to complete authentication after multiple attempts');
  (networkError as any).code = 'NETWORK_ERROR';
  (networkError as any).canRetry = true;
  (networkError as any).suggestedAction = 'Please check your internet connection and try again';
  (networkError as any).originalError = lastError;
  throw networkError;
}

/**
 * Maps OAuth error codes to user-friendly messages
 */
export function mapOAuthError(errorCode: string, errorDescription?: string): OAuthError {
  const errorMap: Record<string, OAuthError> = {
    // Google OAuth errors
    access_denied: {
      code: 'access_denied',
      message: 'Access was denied',
      suggestion: 'You need to grant permission to continue. Please try signing in again.',
    },
    invalid_request: {
      code: 'invalid_request',
      message: 'Invalid request',
      suggestion: 'There was a problem with the authentication request. Please try again.',
    },
    unauthorized_client: {
      code: 'unauthorized_client',
      message: 'Unauthorized client',
      suggestion: 'There was a configuration issue. Please contact support.',
    },
    unsupported_response_type: {
      code: 'unsupported_response_type',
      message: 'Unsupported response type',
      suggestion: 'There was a technical issue. Please contact support.',
    },
    invalid_scope: {
      code: 'invalid_scope',
      message: 'Invalid scope',
      suggestion: 'There was a permission issue. Please try again.',
    },
    server_error: {
      code: 'server_error',
      message: 'Server error',
      suggestion: 'Google encountered an error. Please try again in a few minutes.',
    },
    temporarily_unavailable: {
      code: 'temporarily_unavailable',
      message: 'Service temporarily unavailable',
      suggestion: 'Google services are temporarily unavailable. Please try again later.',
    },
    
    // Backend OAuth errors
    ACCOUNT_CONFLICT: {
      code: 'ACCOUNT_CONFLICT',
      message: 'Account already exists',
      suggestion: 'An account with this email already exists. Please sign in instead.',
    },
    INVALID_OAUTH_STATE: {
      code: 'INVALID_OAUTH_STATE',
      message: 'Invalid authentication session',
      suggestion: 'Your authentication session has expired. Please try signing in again.',
    },
    CSRF_TOKEN_MISMATCH: {
      code: 'CSRF_TOKEN_MISMATCH',
      message: 'Security validation failed',
      suggestion: 'Please refresh the page and try again.',
    },
    RATE_LIMIT_EXCEEDED: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many attempts',
      suggestion: 'Please wait a few minutes before trying again.',
    },
    NETWORK_ERROR: {
      code: 'NETWORK_ERROR',
      message: 'Network connection error',
      suggestion: 'Please check your internet connection and try again.',
    },
    NETWORK_CONNECTION_ERROR: {
      code: 'NETWORK_CONNECTION_ERROR',
      message: 'Unable to connect',
      suggestion: 'Please check your internet connection and try again.',
    },
    NETWORK_TIMEOUT_ERROR: {
      code: 'NETWORK_TIMEOUT_ERROR',
      message: 'Request timed out',
      suggestion: 'The request took too long. Please try again.',
    },
    TOKEN_EXPIRED: {
      code: 'TOKEN_EXPIRED',
      message: 'Session expired',
      suggestion: 'Your session has expired. Please sign in again.',
    },
    TOKEN_INVALID_SIGNATURE: {
      code: 'TOKEN_INVALID_SIGNATURE',
      message: 'Invalid authentication',
      suggestion: 'There was a security issue. Please sign in again.',
    },
    PROFILE_VALIDATION_FAILED: {
      code: 'PROFILE_VALIDATION_FAILED',
      message: 'Incomplete Google profile',
      suggestion: 'Your Google account is missing required information. Please sign up manually.',
    },
    GOOGLE_OAUTH_ERROR: {
      code: 'GOOGLE_OAUTH_ERROR',
      message: 'Google authentication failed',
      suggestion: 'There was an issue with Google authentication. Please try again.',
    },
  };
  
  return errorMap[errorCode] || {
    code: errorCode,
    message: errorDescription || 'Unknown error occurred',
    suggestion: 'Please try again or contact support if the problem persists.',
  };
}

/**
 * Handles successful authentication by storing tokens and user data
 */
export function handleAuthSuccess(authResult: {
  access_token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}): void {
  if (typeof window === 'undefined') return;
  
  // Store authentication data in localStorage
  localStorage.setItem('access_token', authResult.access_token);
  localStorage.setItem('user', JSON.stringify(authResult.user));
  
  // Also store token as cookie for middleware access
  // Set cookie with 30 days expiration to match JWT expiration
  const expirationDate = new Date();
  expirationDate.setDate(expirationDate.getDate() + 30);
  
  // Note: We can't set httpOnly cookies from client-side JavaScript
  // But we can set a regular cookie that the middleware can read
  const isSecure = window.location.protocol === 'https:';
  document.cookie = `access_token=${authResult.access_token}; expires=${expirationDate.toUTCString()}; path=/; ${isSecure ? 'secure;' : ''} samesite=strict`;
  
  // Clean up any OAuth state
  sessionStorage.removeItem('oauth_state');
  sessionStorage.removeItem('google_auth_mode');
}

/**
 * Retry mechanism for OAuth operations
 */
export async function retryOAuthOperation<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: any;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      
      // Check if error is retryable
      const isRetryable = (error as any).canRetry || 
                         (error as any).code === 'NETWORK_ERROR' ||
                         (error as any).code === 'NETWORK_CONNECTION_ERROR' ||
                         (error as any).code === 'NETWORK_TIMEOUT_ERROR';
      
      if (!isRetryable || attempt === maxRetries) {
        throw error;
      }
      
      // Calculate delay with exponential backoff
      const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), 10000);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

/**
 * Enhanced OAuth configuration fetch with retry
 */
export async function getGoogleOAuthConfigWithRetry(): Promise<OAuthConfig> {
  return retryOAuthOperation(async () => {
    const response = await fetch(`${API_URL}/auth/google/config`);
    
    if (!response.ok) {
      const error = new Error('Failed to fetch OAuth configuration');
      (error as any).code = response.status >= 500 ? 'NETWORK_ERROR' : 'CONFIG_ERROR';
      (error as any).canRetry = response.status >= 500;
      throw error;
    }
    
    return response.json();
  });
}

/**
 * Check if an error suggests using alternative authentication
 */
export function shouldUseAlternativeAuth(error: any): boolean {
  const alternativeAuthCodes = [
    'ACCOUNT_CONFLICT',
    'PROFILE_VALIDATION_FAILED',
    'GOOGLE_OAUTH_ERROR',
    'RATE_LIMIT_EXCEEDED',
    'access_denied'
  ];
  
  return alternativeAuthCodes.includes(error.code);
}

/**
 * Get recovery actions for different error types
 */
export function getErrorRecoveryActions(error: any, mode?: 'login' | 'signup'): {
  primary: { label: string; action: string; url?: string };
  secondary?: { label: string; action: string; url?: string };
  alternative?: { label: string; action: string; url?: string };
} {
  const errorCode = error.code;
  
  switch (errorCode) {
    case 'ACCOUNT_CONFLICT':
      if (mode === 'signup') {
        return {
          primary: { label: 'Sign In Instead', action: 'redirect', url: '/login' },
          secondary: { label: 'Try Different Account', action: 'retry' },
          alternative: { label: 'Sign In with Email', action: 'redirect', url: '/login' }
        };
      } else {
        return {
          primary: { label: 'Create Account', action: 'redirect', url: '/signup' },
          secondary: { label: 'Try Again', action: 'retry' },
          alternative: { label: 'Sign Up with Email', action: 'redirect', url: '/signup' }
        };
      }
      
    case 'access_denied':
      return {
        primary: { label: 'Try Again', action: 'retry' },
        secondary: { label: 'Sign In with Email', action: 'redirect', url: '/login' },
        alternative: { label: 'Create Account with Email', action: 'redirect', url: '/signup' }
      };
      
    case 'RATE_LIMIT_EXCEEDED':
      return {
        primary: { label: 'Wait and Try Again', action: 'wait_retry' },
        alternative: { label: 'Use Email Instead', action: 'redirect', url: mode === 'login' ? '/login' : '/signup' }
      };
      
    case 'NETWORK_ERROR':
    case 'NETWORK_CONNECTION_ERROR':
    case 'NETWORK_TIMEOUT_ERROR':
      return {
        primary: { label: 'Try Again', action: 'retry' },
        secondary: { label: 'Check Connection', action: 'check_connection' }
      };
      
    case 'PROFILE_VALIDATION_FAILED':
      return {
        primary: { label: 'Sign Up Manually', action: 'redirect', url: '/signup' },
        secondary: { label: 'Try Different Google Account', action: 'retry' }
      };
      
    default:
      return {
        primary: { label: 'Try Again', action: 'retry' },
        secondary: { label: 'Use Email Instead', action: 'redirect', url: mode === 'login' ? '/login' : '/signup' }
      };
  }
}

/**
 * Determines the appropriate redirect URL after authentication failure
 */
export function getFailureRedirectUrl(errorCode?: string, mode?: 'login' | 'signup'): string {
  // Account conflict - redirect based on mode
  if (errorCode === 'ACCOUNT_CONFLICT') {
    return mode === 'signup' ? '/login' : '/signup';
  }
  
  // Profile validation failed - redirect to manual signup
  if (errorCode === 'PROFILE_VALIDATION_FAILED') {
    return '/signup';
  }
  
  // User denied access - return to original page
  if (errorCode === 'access_denied') {
    return mode === 'login' ? '/login' : '/signup';
  }
  
  // Rate limit - return to original page with message
  if (errorCode === 'RATE_LIMIT_EXCEEDED') {
    return mode === 'login' ? '/login' : '/signup';
  }
  
  // Default to original page
  return mode === 'login' ? '/login' : '/signup';
}

/**
 * Create user-friendly error message with recovery suggestions
 */
export function createUserFriendlyError(error: any): {
  title: string;
  message: string;
  suggestion: string;
  canRetry: boolean;
  retryDelay?: number;
} {
  const mappedError = mapOAuthError(error.code, error.message);
  
  return {
    title: getErrorTitle(error.code),
    message: mappedError.message,
    suggestion: mappedError.suggestion || 'Please try again or contact support.',
    canRetry: error.canRetry || false,
    retryDelay: error.retryAfter
  };
}

/**
 * Get appropriate error title for different error types
 */
function getErrorTitle(errorCode: string): string {
  switch (errorCode) {
    case 'access_denied':
      return 'Permission Required';
    case 'ACCOUNT_CONFLICT':
      return 'Account Already Exists';
    case 'NETWORK_ERROR':
    case 'NETWORK_CONNECTION_ERROR':
    case 'NETWORK_TIMEOUT_ERROR':
      return 'Connection Problem';
    case 'RATE_LIMIT_EXCEEDED':
      return 'Too Many Attempts';
    case 'TOKEN_EXPIRED':
      return 'Session Expired';
    case 'PROFILE_VALIDATION_FAILED':
      return 'Incomplete Profile';
    default:
      return 'Authentication Failed';
  }
}