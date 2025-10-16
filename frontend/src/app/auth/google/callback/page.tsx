'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import {
  validateOAuthState,
  exchangeCodeForToken,
  handleAuthSuccess,
  mapOAuthError,
  getFailureRedirectUrl,
  getErrorRecoveryActions,
  type OAuthError
} from '@/lib/oauth-utils';

interface AuthResult {
  access_token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export default function GoogleCallbackPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [error, setError] = useState<OAuthError | null>(null);
  const [user, setUser] = useState<AuthResult['user'] | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'signup' | undefined>();

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Get parameters from URL
        const code = searchParams.get('code');
        const state = searchParams.get('state');
        const errorParam = searchParams.get('error');
        const errorDescription = searchParams.get('error_description');

        // Handle OAuth errors from Google
        if (errorParam) {
          const oauthError = mapOAuthError(errorParam, errorDescription || undefined);
          setError(oauthError);
          setStatus('error');
          return;
        }

        // Validate required parameters
        if (!code || !state) {
          setError({
            code: 'missing_params',
            message: 'Missing required parameters',
            suggestion: 'The authentication response was incomplete. Please try signing in again.'
          });
          setStatus('error');
          return;
        }

        // Validate OAuth state
        const stateValidation = validateOAuthState(state);
        if (!stateValidation.valid) {
          setError({
            code: 'invalid_state',
            message: 'Invalid or expired authentication request',
            suggestion: 'The authentication session has expired. Please try signing in again.'
          });
          setStatus('error');
          return;
        }

        setAuthMode(stateValidation.mode);

        // Exchange authorization code for tokens
        const authResult = await exchangeCodeForToken(code, state);

        // Handle successful authentication
        handleAuthSuccess(authResult);
        setUser(authResult.user);
        setStatus('success');

        // Redirect to dashboard after a brief success display
        setTimeout(() => {
          router.push('/dashboard');
        }, 2000);

      } catch (error: any) {
        console.error('OAuth callback error:', error);

        // Handle structured errors from backend
        if (error.code) {
          const mappedError = mapOAuthError(error.code, error.message);
          setError({
            code: error.code,
            message: mappedError.message,
            suggestion: mappedError.suggestion || error.suggestedAction
          });
        } else if (error.statusCode) {
          // Handle HTTP status code errors
          switch (error.statusCode) {
            case 409:
              setError({
                code: 'ACCOUNT_CONFLICT',
                message: 'Account already exists',
                suggestion: 'An account with this email already exists. Please sign in instead.'
              });
              break;
            case 401:
              setError({
                code: 'AUTHENTICATION_FAILED',
                message: 'Authentication failed',
                suggestion: 'Your Google account could not be verified. Please try again.'
              });
              break;
            case 400:
              setError({
                code: 'INVALID_REQUEST',
                message: 'Invalid authentication request',
                suggestion: 'Please try signing in again from the beginning.'
              });
              break;
            case 429:
              setError({
                code: 'RATE_LIMIT_EXCEEDED',
                message: 'Too many attempts',
                suggestion: 'Please wait a few minutes before trying again.'
              });
              break;
            case 500:
            case 502:
            case 503:
              setError({
                code: 'SERVER_ERROR',
                message: 'Server error',
                suggestion: 'Our servers are experiencing issues. Please try again in a few minutes.'
              });
              break;
            default:
              setError({
                code: 'HTTP_ERROR',
                message: `HTTP ${error.statusCode} error`,
                suggestion: 'Please try again or contact support if the problem persists.'
              });
          }
        } else if (error instanceof Error) {
          // Handle generic JavaScript errors
          if (error.message.includes('fetch') || error.message.includes('network')) {
            setError({
              code: 'NETWORK_ERROR',
              message: 'Network connection error',
              suggestion: 'Please check your internet connection and try again.'
            });
          } else {
            setError({
              code: 'UNKNOWN_ERROR',
              message: error.message || 'An unexpected error occurred',
              suggestion: 'Please try again or contact support if the problem persists.'
            });
          }
        } else {
          setError({
            code: 'UNKNOWN_ERROR',
            message: 'An unexpected error occurred',
            suggestion: 'Please try again or contact support if the problem persists.'
          });
        }

        setStatus('error');
      }
    };

    handleCallback();
  }, [searchParams, router]);

  const handleRetry = () => {
    const redirectPath = getFailureRedirectUrl(error?.code, authMode);
    router.push(redirectPath);
  };



  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
            <CardTitle>Completing Sign In</CardTitle>
            <CardDescription>
              Please wait while we verify your Google account...
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (status === 'success') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              <CheckCircle className="h-8 w-8 text-green-500" />
            </div>
            <CardTitle>Sign In Successful</CardTitle>
            <CardDescription>
              Welcome back, {user?.name}! Redirecting to your dashboard...
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="flex justify-center mb-4">
              {error?.code === 'access_denied' ? (
                <AlertTriangle className="h-8 w-8 text-yellow-500" />
              ) : (
                <XCircle className="h-8 w-8 text-red-500" />
              )}
            </div>
            <CardTitle>
              {error?.code === 'access_denied' ? 'Access Denied' : 'Sign In Failed'}
            </CardTitle>
            <CardDescription>
              {error?.message}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error?.suggestion && (
              <Alert>
                <AlertDescription>
                  {error.suggestion}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-2">
              {(() => {
                const recoveryActions = getErrorRecoveryActions(error, authMode);

                return (
                  <>
                    <Button
                      onClick={() => {
                        if (recoveryActions.primary.action === 'retry') {
                          handleRetry();
                        } else if (recoveryActions.primary.action === 'redirect' && recoveryActions.primary.url) {
                          router.push(recoveryActions.primary.url);
                        } else if (recoveryActions.primary.action === 'wait_retry') {
                          // Implement wait and retry logic
                          setTimeout(() => handleRetry(), 5000);
                        }
                      }}
                      className="w-full"
                    >
                      {recoveryActions.primary.label}
                    </Button>

                    {recoveryActions.secondary && (
                      <Button
                        onClick={() => {
                          if (recoveryActions.secondary!.action === 'retry') {
                            handleRetry();
                          } else if (recoveryActions.secondary!.action === 'redirect' && recoveryActions.secondary!.url) {
                            router.push(recoveryActions.secondary!.url);
                          } else if (recoveryActions.secondary!.action === 'check_connection') {
                            // Open network troubleshooting
                            window.open('https://support.google.com/chrome/answer/95669', '_blank');
                          }
                        }}
                        variant="outline"
                        className="w-full"
                      >
                        {recoveryActions.secondary.label}
                      </Button>
                    )}

                    {recoveryActions.alternative && (
                      <Button
                        onClick={() => {
                          if (recoveryActions.alternative!.action === 'retry') {
                            handleRetry();
                          } else if (recoveryActions.alternative!.action === 'redirect' && recoveryActions.alternative!.url) {
                            router.push(recoveryActions.alternative!.url);
                          }
                        }}
                        variant="outline"
                        className="w-full"
                      >
                        {recoveryActions.alternative.label}
                      </Button>
                    )}
                  </>
                );
              })()}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return null;
}