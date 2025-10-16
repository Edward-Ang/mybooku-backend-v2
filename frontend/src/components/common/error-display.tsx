"use client";

import { AlertTriangle, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface ErrorDisplayProps {
  error: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  isRetrying?: boolean;
  retryAttempts?: number;
  maxAttempts?: number;
  variant?: 'inline' | 'card' | 'banner';
  showDetails?: boolean;
}

export function ErrorDisplay({
  error,
  onRetry,
  onDismiss,
  isRetrying = false,
  retryAttempts = 0,
  maxAttempts = 3,
  variant = 'banner',
  showDetails = false,
}: ErrorDisplayProps) {
  const isNetworkError = error.toLowerCase().includes('network') || 
                         error.toLowerCase().includes('fetch') ||
                         error.toLowerCase().includes('connection');

  const getErrorIcon = () => {
    if (isNetworkError) {
      return <WifiOff className="h-5 w-5" />;
    }
    return <AlertTriangle className="h-5 w-5" />;
  };

  const getErrorTitle = () => {
    if (isNetworkError) {
      return "Connection Problem";
    }
    return "Something went wrong";
  };

  const getErrorMessage = () => {
    if (isNetworkError) {
      return "Unable to connect to the server. Please check your internet connection and try again.";
    }
    return error;
  };

  const content = (
    <div className="flex items-start gap-3">
      <div className="text-red-500 mt-0.5">
        {getErrorIcon()}
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="font-medium text-red-800 mb-1">
          {getErrorTitle()}
        </h4>
        <p className="text-red-700 text-sm mb-3">
          {getErrorMessage()}
        </p>
        
        {retryAttempts > 0 && (
          <p className="text-red-600 text-xs mb-3">
            Attempt {retryAttempts} of {maxAttempts}
          </p>
        )}

        {showDetails && process.env.NODE_ENV === 'development' && (
          <details className="mb-3">
            <summary className="text-xs text-red-600 cursor-pointer">
              Technical Details
            </summary>
            <pre className="text-xs text-red-600 mt-1 whitespace-pre-wrap break-words bg-red-50 p-2 rounded">
              {error}
            </pre>
          </details>
        )}

        <div className="flex gap-2">
          {onRetry && (
            <Button
              onClick={onRetry}
              disabled={isRetrying}
              size="sm"
              variant="outline"
              className="text-red-700 border-red-300 hover:bg-red-50"
            >
              {isRetrying ? (
                <>
                  <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                  Retrying...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Try Again
                </>
              )}
            </Button>
          )}
          {onDismiss && (
            <Button
              onClick={onDismiss}
              size="sm"
              variant="ghost"
              className="text-red-700 hover:bg-red-50"
            >
              Dismiss
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  if (variant === 'card') {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="p-4">
          {content}
        </CardContent>
      </Card>
    );
  }

  if (variant === 'inline') {
    return (
      <div className="p-3 bg-red-50 border border-red-200 rounded-md">
        {content}
      </div>
    );
  }

  // Default banner variant
  return (
    <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-6">
      {content}
    </div>
  );
}

// Specialized component for empty states with errors
export function EmptyStateWithError({
  title,
  description,
  error,
  onRetry,
  icon: Icon = AlertTriangle,
  isRetrying = false,
}: {
  title: string;
  description: string;
  error?: string;
  onRetry?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
  isRetrying?: boolean;
}) {
  return (
    <div className="text-center py-12">
      <Icon className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
      <h2 className="text-xl font-semibold mb-2">{title}</h2>
      <p className="text-muted-foreground mb-6 max-w-md mx-auto">
        {description}
      </p>
      
      {error && (
        <div className="max-w-md mx-auto mb-6">
          <ErrorDisplay
            error={error}
            onRetry={onRetry}
            isRetrying={isRetrying}
            variant="inline"
          />
        </div>
      )}
    </div>
  );
}