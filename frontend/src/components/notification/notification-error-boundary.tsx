/**
 * Notification Error Boundary
 * Specialized error boundary for notification components with recovery options
 */

"use client";

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Home, Bug } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { NotificationErrorHandler, NotificationError } from '@/lib/notification-error-handler';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  context?: string;
  showDetails?: boolean;
  enableRecovery?: boolean;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
  parsedError?: NotificationError;
  retryCount: number;
  showDetails: boolean;
}

export class NotificationErrorBoundary extends Component<Props, State> {
  private maxRetries = 3;
  private retryTimeout?: NodeJS.Timeout;

  constructor(props: Props) {
    super(props);
    this.state = { 
      hasError: false, 
      retryCount: 0,
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    const parsedError = NotificationErrorHandler.parseError(error);
    return { 
      hasError: true, 
      error,
      parsedError,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { onError, context } = this.props;
    
    // Log the error with context
    NotificationErrorHandler.logError(error, context, {
      componentStack: errorInfo.componentStack,
      errorBoundary: 'NotificationErrorBoundary',
      retryCount: this.state.retryCount,
    });
    
    // Update state with error info
    this.setState({ errorInfo });
    
    // Call the onError callback if provided
    if (onError) {
      onError(error, errorInfo);
    }
    
    // Report to error tracking service (if available)
    this.reportError(error, errorInfo);
  }

  componentWillUnmount() {
    if (this.retryTimeout) {
      clearTimeout(this.retryTimeout);
    }
  }

  private reportError = (error: Error, errorInfo: ErrorInfo) => {
    // Report to error tracking service (e.g., Sentry, LogRocket, etc.)
    if (typeof window !== 'undefined' && (window as any).Sentry) {
      (window as any).Sentry.captureException(error, {
        contexts: {
          react: {
            componentStack: errorInfo.componentStack,
          },
        },
        tags: {
          errorBoundary: 'NotificationErrorBoundary',
          context: this.props.context || 'unknown',
        },
      });
    }
  };

  private handleRetry = () => {
    const { retryCount } = this.state;
    
    if (retryCount >= this.maxRetries) {
      return;
    }
    
    // Clear the error state to retry rendering
    this.setState({ 
      hasError: false, 
      error: undefined, 
      errorInfo: undefined,
      parsedError: undefined,
      retryCount: retryCount + 1,
    });
  };

  private handleAutoRetry = () => {
    const { parsedError, retryCount } = this.state;
    
    // Only auto-retry for retryable errors
    if (!parsedError?.retryable || retryCount >= this.maxRetries) {
      return;
    }
    
    // Auto-retry after a delay
    const delay = Math.min(1000 * Math.pow(2, retryCount), 10000); // Exponential backoff
    
    this.retryTimeout = setTimeout(() => {
      this.handleRetry();
    }, delay);
  };

  private handleReset = () => {
    this.setState({ 
      hasError: false, 
      error: undefined, 
      errorInfo: undefined,
      parsedError: undefined,
      retryCount: 0,
    });
  };

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    window.location.href = '/';
  };

  private toggleDetails = () => {
    this.setState(prev => ({ showDetails: !prev.showDetails }));
  };

  render() {
    const { children, fallback, context, showDetails = false, enableRecovery = true } = this.props;
    const { hasError, error, errorInfo, parsedError, retryCount, showDetails: showDetailsState } = this.state;

    if (hasError && error) {
      // Use custom fallback if provided
      if (fallback) {
        return fallback;
      }

      const canRetry = enableRecovery && parsedError?.retryable && retryCount < this.maxRetries;
      const shouldShowDetails = showDetails || showDetailsState;

      return (
        <div className="flex items-center justify-center min-h-[400px] p-4">
          <Card className="w-full max-w-2xl">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0">
                  <AlertTriangle className="h-8 w-8 text-destructive" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-lg">
                    {context ? `${context} Error` : 'Notification System Error'}
                  </CardTitle>
                  <CardDescription className="mt-1">
                    {parsedError?.message || 'An unexpected error occurred in the notification system'}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {parsedError && (
                    <Badge variant={
                      parsedError.severity === 'critical' || parsedError.severity === 'high' 
                        ? 'destructive' 
                        : 'secondary'
                    }>
                      {parsedError.severity}
                    </Badge>
                  )}
                  {retryCount > 0 && (
                    <Badge variant="outline">
                      Retry {retryCount}/{this.maxRetries}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Error Details */}
              {parsedError?.details && (
                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Details</AlertTitle>
                  <AlertDescription>{parsedError.details}</AlertDescription>
                </Alert>
              )}

              {/* Recovery Actions */}
              {enableRecovery && (
                <div className="flex flex-wrap gap-2">
                  {canRetry && (
                    <Button onClick={this.handleRetry} className="flex items-center gap-2">
                      <RefreshCw className="h-4 w-4" />
                      Try Again
                    </Button>
                  )}
                  
                  <Button onClick={this.handleReset} variant="outline" className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4" />
                    Reset Component
                  </Button>
                  
                  <Button onClick={this.handleReload} variant="outline" className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4" />
                    Reload Page
                  </Button>
                  
                  <Button onClick={this.handleGoHome} variant="secondary" className="flex items-center gap-2">
                    <Home className="h-4 w-4" />
                    Go Home
                  </Button>
                </div>
              )}

              {/* Technical Details */}
              <Collapsible open={shouldShowDetails} onOpenChange={this.toggleDetails}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="flex items-center gap-2">
                    <Bug className="h-4 w-4" />
                    {shouldShowDetails ? 'Hide' : 'Show'} Technical Details
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-3">
                  <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                    {parsedError && (
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <span className="font-medium">Error Code:</span>
                          <div className="font-mono text-xs mt-1">{parsedError.code}</div>
                        </div>
                        <div>
                          <span className="font-medium">Retryable:</span>
                          <div className="mt-1">{parsedError.retryable ? 'Yes' : 'No'}</div>
                        </div>
                      </div>
                    )}
                    
                    <div>
                      <span className="font-medium text-sm">Error Message:</span>
                      <pre className="bg-background rounded p-2 mt-1 text-xs overflow-auto">
                        {error.message}
                      </pre>
                    </div>
                    
                    {process.env.NODE_ENV === 'development' && error.stack && (
                      <div>
                        <span className="font-medium text-sm">Stack Trace:</span>
                        <pre className="bg-background rounded p-2 mt-1 text-xs overflow-auto max-h-40">
                          {error.stack}
                        </pre>
                      </div>
                    )}
                    
                    {process.env.NODE_ENV === 'development' && errorInfo && (
                      <div>
                        <span className="font-medium text-sm">Component Stack:</span>
                        <pre className="bg-background rounded p-2 mt-1 text-xs overflow-auto max-h-40">
                          {errorInfo.componentStack}
                        </pre>
                      </div>
                    )}
                    
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium">Timestamp:</span> {new Date().toLocaleString()}
                    </div>
                  </div>
                </CollapsibleContent>
              </Collapsible>

              {/* Auto-retry notification */}
              {canRetry && parsedError?.retryable && (
                <Alert>
                  <RefreshCw className="h-4 w-4" />
                  <AlertTitle>Auto-retry Available</AlertTitle>
                  <AlertDescription>
                    This error may be temporary. The component will automatically retry in a few seconds,
                    or you can try again manually using the button above.
                  </AlertDescription>
                </Alert>
              )}

              {/* Help text */}
              <div className="text-sm text-muted-foreground">
                If this error persists, please try refreshing the page or contact support with the error details above.
              </div>
            </CardContent>
          </Card>
        </div>
      );
    }

    return children;
  }
}

// HOC for wrapping components with notification error boundary
export function withNotificationErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  options?: {
    context?: string;
    showDetails?: boolean;
    enableRecovery?: boolean;
    fallback?: ReactNode;
  }
) {
  const WrappedComponent = (props: P) => (
    <NotificationErrorBoundary {...options}>
      <Component {...props} />
    </NotificationErrorBoundary>
  );

  WrappedComponent.displayName = `withNotificationErrorBoundary(${Component.displayName || Component.name})`;
  
  return WrappedComponent;
}

// Hook for handling errors in functional components
export function useNotificationErrorHandler(context?: string) {
  const [error, setError] = React.useState<Error | null>(null);

  const handleError = React.useCallback((error: Error) => {
    NotificationErrorHandler.logError(error, context);
    setError(error);
  }, [context]);

  const clearError = React.useCallback(() => {
    setError(null);
  }, []);

  // Throw error to be caught by error boundary
  if (error) {
    throw error;
  }

  return { handleError, clearError };
}