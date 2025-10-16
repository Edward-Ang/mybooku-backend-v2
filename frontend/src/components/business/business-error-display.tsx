'use client';

import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useBusinessContext } from '@/contexts/business-context';
import { useRouter } from 'next/navigation';

interface BusinessErrorDisplayProps {
  title?: string;
  description?: string;
  error?: string | null;
  showRetry?: boolean;
  showHome?: boolean;
  onRetry?: () => void;
  className?: string;
}

export function BusinessErrorDisplay({
  title = "Something went wrong",
  description = "There was an error with your business data. Please try again.",
  error,
  showRetry = true,
  showHome = true,
  onRetry,
  className,
}: BusinessErrorDisplayProps) {
  const { retryLastOperation, clearError } = useBusinessContext();
  const router = useRouter();

  const handleRetry = async () => {
    try {
      clearError();
      if (onRetry) {
        await onRetry();
      } else {
        await retryLastOperation();
      }
    } catch (error) {
      console.error('Retry failed:', error);
    }
  };

  const handleGoHome = () => {
    router.push('/dashboard');
  };

  return (
    <div className={`min-h-[400px] flex items-center justify-center p-6 ${className}`}>
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-destructive/10 flex items-center justify-center">
            <AlertTriangle className="h-6 w-6 text-destructive" />
          </div>
          <CardTitle className="text-lg">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground text-center">
            {description}
          </p>
          
          {error && (
            <details className="text-xs text-muted-foreground">
              <summary className="cursor-pointer hover:text-foreground">
                Error details
              </summary>
              <pre className="mt-2 p-2 bg-muted rounded text-xs overflow-auto">
                {error}
              </pre>
            </details>
          )}

          <div className="flex gap-2 justify-center">
            {showRetry && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleRetry}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Again
              </Button>
            )}
            {showHome && (
              <Button size="sm" onClick={handleGoHome}>
                <Home className="h-4 w-4 mr-2" />
                Go Home
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Inline error display for smaller spaces
export function InlineBusinessError({
  error,
  onRetry,
  onDismiss,
}: {
  error: string;
  onRetry?: () => void;
  onDismiss?: () => void;
}) {
  const { retryLastOperation, clearError } = useBusinessContext();

  const handleRetry = async () => {
    try {
      if (onRetry) {
        await onRetry();
      } else {
        await retryLastOperation();
      }
    } catch (error) {
      console.error('Retry failed:', error);
    }
  };

  const handleDismiss = () => {
    if (onDismiss) {
      onDismiss();
    } else {
      clearError();
    }
  };

  return (
    <div className="flex items-center gap-2 p-3 bg-destructive/10 border border-destructive/20 rounded-md">
      <AlertTriangle className="h-4 w-4 text-destructive flex-shrink-0" />
      <span className="text-sm text-destructive flex-1">{error}</span>
      <div className="flex gap-1">
        {onRetry && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRetry}
            className="h-6 w-6 p-0 text-destructive hover:text-destructive"
          >
            <RefreshCw className="h-3 w-3" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDismiss}
          className="h-6 w-6 p-0 text-destructive hover:text-destructive"
        >
          ×
        </Button>
      </div>
    </div>
  );
}