import React from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertTriangle, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { ApiError, NetworkError, AvailabilityValidationError } from '@/lib/api';

interface AvailabilityErrorDisplayProps {
  error: Error | null;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function AvailabilityErrorDisplay({ 
  error, 
  onRetry, 
  onDismiss, 
  className 
}: AvailabilityErrorDisplayProps) {
  if (!error) return null;

  const getErrorIcon = () => {
    if (error instanceof NetworkError) {
      return <WifiOff className="h-4 w-4" />;
    }
    return <AlertTriangle className="h-4 w-4" />;
  };

  const getErrorTitle = () => {
    if (error instanceof NetworkError) {
      return 'Connection Error';
    } else if (error instanceof AvailabilityValidationError) {
      return 'Validation Error';
    } else if (error instanceof ApiError) {
      return `Server Error (${error.status})`;
    }
    return 'Error';
  };

  const getErrorDescription = () => {
    if (error instanceof AvailabilityValidationError) {
      return (
        <div className="space-y-2">
          <p>{error.message}</p>
          {error.validationErrors.length > 0 && (
            <div className="space-y-1">
              <p className="font-medium text-sm">Validation issues:</p>
              <ul className="list-disc list-inside space-y-1 text-sm">
                {error.validationErrors.map((validationError, index) => (
                  <li key={index}>
                    <span className="font-medium">{validationError.field}:</span> {validationError.message}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }
    return error.message;
  };

  const canRetry = error instanceof NetworkError || error instanceof ApiError;

  return (
    <Alert variant="destructive" className={className}>
      <div className="flex items-start space-x-2">
        {getErrorIcon()}
        <div className="flex-1 space-y-2">
          <div className="font-medium">{getErrorTitle()}</div>
          <AlertDescription>
            {getErrorDescription()}
          </AlertDescription>
          <div className="flex space-x-2">
            {canRetry && onRetry && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="h-8"
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Retry
              </Button>
            )}
            {onDismiss && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onDismiss}
                className="h-8"
              >
                Dismiss
              </Button>
            )}
          </div>
        </div>
      </div>
    </Alert>
  );
}

// Utility function to determine if an error is retryable
export function isRetryableError(error: Error): boolean {
  return error instanceof NetworkError || 
         (error instanceof ApiError && error.status >= 500);
}

// Utility function to get user-friendly error message
export function getErrorMessage(error: Error): string {
  if (error instanceof AvailabilityValidationError) {
    return `Availability validation failed: ${error.message}`;
  } else if (error instanceof NetworkError) {
    return 'Network connection failed. Please check your internet connection and try again.';
  } else if (error instanceof ApiError) {
    if (error.status === 400) {
      return 'Invalid data provided. Please check your input and try again.';
    } else if (error.status === 401) {
      return 'Authentication failed. Please log in again.';
    } else if (error.status === 403) {
      return 'You do not have permission to perform this action.';
    } else if (error.status === 404) {
      return 'The requested resource was not found.';
    } else if (error.status >= 500) {
      return 'Server error occurred. Please try again later.';
    }
    return error.message;
  }
  return error.message || 'An unexpected error occurred.';
}