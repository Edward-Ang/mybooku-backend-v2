/**
 * Notification Loading States
 * Loading indicators and skeletons for notification operations
 */

"use client";

import React from 'react';
import { Loader2, Bell, RefreshCw, Settings, Trash2, Check } from 'lucide-react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

// Loading spinner component
interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  text?: string;
}

export function LoadingSpinner({ size = 'md', className, text }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-6 w-6',
    lg: 'h-8 w-8',
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Loader2 className={cn("animate-spin", sizeClasses[size])} />
      {text && <span className="text-sm text-muted-foreground">{text}</span>}
    </div>
  );
}

// Notification item skeleton
export function NotificationItemSkeleton() {
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg border bg-background">
      {/* Icon skeleton */}
      <Skeleton className="h-4 w-4 rounded-full mt-0.5 flex-shrink-0" />
      
      {/* Content skeleton */}
      <div className="flex-1 space-y-2">
        <div className="flex items-start justify-between gap-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-2 w-2 rounded-full" />
        </div>
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-3 w-2/3" />
        
        {/* Badge skeletons */}
        <div className="flex gap-1 mt-2">
          <Skeleton className="h-5 w-16 rounded-full" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        
        {/* Timestamp and actions */}
        <div className="flex items-center justify-between mt-2">
          <Skeleton className="h-3 w-16" />
          <div className="flex gap-1">
            <Skeleton className="h-6 w-6 rounded" />
            <Skeleton className="h-6 w-6 rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Notification dialog loading state
interface NotificationDialogLoadingProps {
  itemCount?: number;
}

export function NotificationDialogLoading({ itemCount = 3 }: NotificationDialogLoadingProps) {
  return (
    <div className="space-y-4">
      {/* Header skeleton */}
      <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b">
        <div className="flex items-center gap-2">
          <Bell className="h-5 w-5 text-muted-foreground" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-5 w-8 rounded-full" />
        </div>
      </div>
      
      <div className="flex items-center justify-between px-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-7 w-20 rounded" />
      </div>
      
      {/* Content skeleton */}
      <div className="px-4 space-y-3">
        {Array.from({ length: itemCount }).map((_, index) => (
          <NotificationItemSkeleton key={index} />
        ))}
      </div>
      
      {/* Footer skeleton */}
      <div className="px-6 py-3 border-t bg-accent/20">
        <Skeleton className="h-3 w-48 mx-auto" />
      </div>
    </div>
  );
}

// Notification icon loading state
export function NotificationIconLoading() {
  return (
    <Button variant="ghost" size="icon" disabled className="relative">
      <Bell className="h-5 w-5 text-muted-foreground" />
      <div className="absolute -top-1 -right-1 h-4 w-4 bg-muted rounded-full animate-pulse" />
    </Button>
  );
}

// Notification preferences loading state
export function NotificationPreferencesLoading() {
  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        
        {/* Toggle skeletons */}
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="flex items-center justify-between">
              <div className="space-y-1">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-6 w-11 rounded-full" />
            </div>
          ))}
        </div>
      </div>
      
      {/* Timing preferences */}
      <div className="space-y-4">
        <Skeleton className="h-6 w-40" />
        <div className="flex items-center gap-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-20" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
      
      {/* Save button */}
      <div className="flex justify-end">
        <Skeleton className="h-10 w-24" />
      </div>
    </div>
  );
}

// Operation loading states
interface OperationLoadingProps {
  operation: 'marking-read' | 'deleting' | 'loading' | 'saving' | 'retrying';
  text?: string;
  className?: string;
}

export function OperationLoading({ operation, text, className }: OperationLoadingProps) {
  const getOperationConfig = () => {
    switch (operation) {
      case 'marking-read':
        return {
          icon: <Check className="h-4 w-4" />,
          defaultText: 'Marking as read...',
          color: 'text-blue-600',
        };
      case 'deleting':
        return {
          icon: <Trash2 className="h-4 w-4" />,
          defaultText: 'Deleting...',
          color: 'text-red-600',
        };
      case 'saving':
        return {
          icon: <Settings className="h-4 w-4" />,
          defaultText: 'Saving...',
          color: 'text-green-600',
        };
      case 'retrying':
        return {
          icon: <RefreshCw className="h-4 w-4" />,
          defaultText: 'Retrying...',
          color: 'text-orange-600',
        };
      default:
        return {
          icon: <Loader2 className="h-4 w-4" />,
          defaultText: 'Loading...',
          color: 'text-muted-foreground',
        };
    }
  };

  const config = getOperationConfig();

  return (
    <div className={cn("flex items-center gap-2", config.color, className)}>
      <div className="animate-spin">
        {config.icon}
      </div>
      <span className="text-sm">{text || config.defaultText}</span>
    </div>
  );
}

// Inline loading state for buttons
interface ButtonLoadingProps {
  isLoading: boolean;
  children: React.ReactNode;
  loadingText?: string;
  className?: string;
}

export function ButtonLoading({ isLoading, children, loadingText, className }: ButtonLoadingProps) {
  if (!isLoading) {
    return <>{children}</>;
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Loader2 className="h-4 w-4 animate-spin" />
      {loadingText && <span>{loadingText}</span>}
    </div>
  );
}

// Full page loading state for notification system
export function NotificationSystemLoading() {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <div className="relative">
              <Bell className="h-12 w-12 text-muted-foreground" />
              <div className="absolute -top-1 -right-1 h-4 w-4 bg-primary rounded-full animate-pulse" />
            </div>
          </div>
          <Skeleton className="h-6 w-48 mx-auto" />
        </CardHeader>
        <CardContent className="text-center space-y-4">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4 mx-auto" />
          
          <div className="flex justify-center">
            <LoadingSpinner size="md" text="Initializing notification system..." />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



// Retry loading state
interface RetryLoadingProps {
  attempt: number;
  maxAttempts: number;
  onCancel?: () => void;
}

export function RetryLoading({ attempt, maxAttempts, onCancel }: RetryLoadingProps) {
  return (
    <div className="flex items-center justify-center py-8">
      <Card className="w-full max-w-sm">
        <CardContent className="pt-6 text-center space-y-4">
          <div className="flex justify-center">
            <RefreshCw className="h-8 w-8 animate-spin text-primary" />
          </div>
          
          <div>
            <h3 className="font-medium">Retrying...</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Attempt {attempt} of {maxAttempts}
            </p>
          </div>
          
          <div className="w-full bg-secondary rounded-full h-2">
            <div 
              className="bg-primary h-2 rounded-full transition-all duration-300"
              style={{ width: `${(attempt / maxAttempts) * 100}%` }}
            />
          </div>
          
          {onCancel && (
            <Button variant="outline" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}