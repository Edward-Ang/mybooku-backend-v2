"use client";

import React, { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useCustomTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";
import { 
  retryOAuthOperation, 
  storeOAuthState, 
  createUserFriendlyError 
} from "@/lib/oauth-utils";

// Google logo SVG component for better performance and theme integration
const GoogleIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    width="20"
    height="20"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export interface GoogleAuthButtonProps {
  /** Authentication mode - determines button text and behavior */
  mode: 'login' | 'signup';
  /** Success callback with user data */
  onSuccess?: (user: { id: string; name: string; email: string; role: string }) => void;
  /** Error callback with error message */
  onError?: (error: string) => void;
  /** Disabled state */
  disabled?: boolean;
  /** Additional CSS classes */
  className?: string;
  /** Test ID for testing */
  'data-testid'?: string;
}

export function GoogleAuthButton({
  mode,
  onSuccess,
  onError,
  disabled = false,
  className,
  'data-testid': testId,
}: GoogleAuthButtonProps) {
  const { mounted } = useCustomTheme();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Button text based on mode
  const buttonText = mode === 'login' ? 'Sign in with Google' : 'Sign up with Google';
  const loadingText = mode === 'login' ? 'Signing in...' : 'Creating account...';

  // Handle Google OAuth initiation with retry logic
  const handleGoogleAuth = useCallback(async () => {
    if (loading || disabled) return;

    setLoading(true);
    setError(null);

    try {
      // Get Google OAuth configuration with retry
      const config = await retryOAuthOperation(async () => {
        const configResponse = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000"}/auth/google/config?mode=${mode}`,
          {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
            },
          }
        );

        if (!configResponse.ok) {
          const error = new Error('Failed to get Google OAuth configuration');
          (error as any).code = configResponse.status >= 500 ? 'NETWORK_ERROR' : 'CONFIG_ERROR';
          (error as any).canRetry = configResponse.status >= 500;
          throw error;
        }

        return configResponse.json();
      }, 3, 1000);

      // Build Google OAuth URL
      const params = new URLSearchParams({
        client_id: config.clientId,
        redirect_uri: config.redirectUri,
        response_type: 'code',
        scope: config.scope.join(' '),
        state: config.state,
        access_type: 'offline',
        prompt: 'consent',
      });

      const googleAuthUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

      // Store OAuth state for validation
      storeOAuthState(config.state, mode);

      // Redirect to Google OAuth
      window.location.href = googleAuthUrl;
    } catch (err: any) {
      console.error('Google OAuth initiation error:', err);
      
      // Create user-friendly error message
      const friendlyError = createUserFriendlyError(err);
      setError(friendlyError.message);
      onError?.(friendlyError.message);
      setLoading(false);
    }
  }, [loading, disabled, mode, onError]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleGoogleAuth();
    }
  }, [handleGoogleAuth]);

  // Don't render until theme is mounted to prevent hydration mismatch
  if (!mounted) {
    return (
      <Button
        variant="outline"
        size="default"
        disabled
        className={cn(
          "w-full h-11 animate-pulse",
          "bg-muted border-muted-foreground/20",
          className
        )}
        data-testid={testId}
      >
        <div className="w-5 h-5 bg-muted-foreground/20 rounded" />
        <span className="bg-muted-foreground/20 h-4 w-32 rounded" />
      </Button>
    );
  }

  const isDisabled = disabled || loading;

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="default"
        onClick={handleGoogleAuth}
        onKeyDown={handleKeyDown}
        disabled={isDisabled}
        className={cn(
          // Base styling
          "w-full h-11 relative",
          "font-medium text-base",
          "transition-all duration-200 ease-out",

          // Theme-aware styling
          "bg-background border-border/60",
          "text-foreground",
          "hover:bg-accent/50 hover:text-accent-foreground",
          "hover:border-border",

          // Dark theme specific adjustments
          "dark:bg-background dark:border-border/40",
          "dark:hover:bg-accent/30 dark:hover:border-border/60",

          // Focus states for accessibility
          "focus-visible:ring-2 focus-visible:ring-primary/20",
          "focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          "focus-visible:outline-none",

          // Active states
          "active:scale-[0.98] active:shadow-sm",

          // Disabled states
          "disabled:opacity-60 disabled:cursor-not-allowed",
          "disabled:transform-none disabled:shadow-none",

          // Loading states
          loading && "cursor-wait",

          // Responsive touch targets
          "min-h-[44px] sm:min-h-[40px]",
          "touch-manipulation",

          // Enhanced shadow for better depth
          "shadow-sm hover:shadow-md",
          "dark:shadow-black/10 dark:hover:shadow-black/20",

          className
        )}
        aria-label={`${buttonText} - Opens Google authentication in a new window`}
        aria-describedby={error ? "google-auth-error" : undefined}
        data-testid={testId}
      >
        {/* Button Content */}
        <div className="flex items-center justify-center gap-3 w-full">
          {loading ? (
            <>
              {/* Loading spinner */}
              <div
                className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent"
                aria-hidden="true"
              />
              <span className="truncate">
                {loadingText}
              </span>
            </>
          ) : (
            <>
              {/* Google Icon */}
              <GoogleIcon
                className={cn(
                  "flex-shrink-0",
                  "transition-transform duration-200",
                  "group-hover:scale-105"
                )}
              />
              <span className="truncate font-medium">
                {buttonText}
              </span>
            </>
          )}
        </div>

        {/* Loading overlay for better UX */}
        {loading && (
          <div
            className="absolute inset-0 bg-background/50 rounded-lg"
            aria-hidden="true"
          />
        )}
      </Button>

      {/* Error display */}
      {error && (
        <div
          id="google-auth-error"
          className={cn(
            "text-sm text-destructive font-medium",
            "p-2 rounded-md bg-destructive/10 border border-destructive/20",
            "animate-in slide-in-from-top-1 duration-200"
          )}
          role="alert"
          aria-live="polite"
        >
          {error}
        </div>
      )}

      {/* Screen reader status updates */}
      {loading && (
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {mode === 'login'
            ? 'Redirecting to Google for sign in...'
            : 'Redirecting to Google for account creation...'
          }
        </div>
      )}
    </div>
  );
}

// Export for easier testing
export { GoogleIcon };