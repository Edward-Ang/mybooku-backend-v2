"use client";

import React, { useEffect } from 'react';
import { Bell, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNotifications } from '@/contexts/notification-context';
import { cn } from '@/lib/utils';
import { NotificationErrorBoundary } from '@/components/notification/notification-error-boundary';
import { NotificationIconLoading } from '@/components/notification/notification-loading-states';
import { useNotificationOperationErrorHandling } from '@/hooks/use-notification-error-handling';

interface NotificationIconProps {
  businessId: string;
  onClick: () => void;
  className?: string;
}

export function NotificationIcon({ 
  businessId,
  onClick,
  className
}: NotificationIconProps) {
  const { unreadCount, isLoading, error, setDialogOpen, load } = useNotifications(businessId);
  const errorHandling = useNotificationOperationErrorHandling();
  
  // Polling is managed by the notification context

  const handleClick = () => {
    if (error || errorHandling.hasError) {
      // If there's an error, try to retry loading notifications
      errorHandling.retry();
      return;
    }
    
    // Notify context that dialog is opening (no longer pauses polling)
    setDialogOpen(true);
    // Trigger lazy load if needed so dialog has fresh data
    load();
    
    onClick();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleClick();
    }
  };

  // Generate accessible label
  const getAriaLabel = () => {
    if (error || errorHandling.hasError) {
      return "Notification error - click to retry";
    }
    
    if (unreadCount === 0) {
      return "View notifications - no unread notifications";
    }
    
    return `View notifications - ${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`;
  };

  // Show loading state
  if (isLoading && unreadCount === 0) {
    return <NotificationIconLoading />;
  }

  const hasError = error || errorHandling.hasError;

  return (
    <NotificationErrorBoundary context="Notification Icon" enableRecovery={false}>
      <Button
        variant="ghost"
        size="icon"
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          // Enhanced touch targets for mobile accessibility
          "h-10 w-10 relative min-h-[44px] min-w-[44px] sm:h-8 sm:w-8 sm:min-h-[32px] sm:min-w-[32px]",
          // Hover states - theme aware
          "hover:bg-accent hover:text-accent-foreground",
          // Enhanced focus states for better visibility
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          "focus-visible:ring-opacity-75",
          // Touch targets for mobile
          "touch-manipulation",
          // Transitions
          "transition-all duration-200",
          // Error state styling with better contrast
          hasError && "text-destructive hover:text-destructive hover:bg-destructive/10",
          // Loading state
          isLoading && "opacity-75",
          // Custom className
          className
        )}
        aria-label={getAriaLabel()}
        aria-describedby="notification-icon-help"
        data-testid="notification-icon"
        disabled={isLoading}
        title={getAriaLabel()}
      >
        {/* Bell or error icon */}
        {hasError ? (
          <AlertTriangle 
            className="h-5 w-5 sm:h-4 sm:w-4 animate-pulse" 
            aria-hidden="true" 
          />
        ) : (
          <Bell 
            className={cn(
              "h-5 w-5 sm:h-4 sm:w-4 transition-transform duration-200",
              // Subtle animation when there are notifications
              unreadCount > 0 && "animate-pulse"
            )} 
            aria-hidden="true" 
          />
        )}
        
        {/* Badge for unread count or error indicator */}
        {hasError ? (
          <span
            className="absolute -top-1 -right-1 h-3 w-3 bg-destructive rounded-full animate-pulse"
            aria-label="Error indicator"
            role="status"
          />
        ) : unreadCount > 0 ? (
          <NotificationBadge count={unreadCount} />
        ) : null}

        {/* Hidden help text for screen readers */}
        <div id="notification-icon-help" className="sr-only">
          {hasError 
            ? "There was an error loading notifications. Click to retry."
            : unreadCount > 0 
              ? `You have ${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}. Click to view them.`
              : "Click to view your notifications."
          }
        </div>
      </Button>
    </NotificationErrorBoundary>
  );
}

interface NotificationBadgeProps {
  count: number;
  maxCount?: number;
  className?: string;
}

export function NotificationBadge({ 
  count, 
  maxCount = 99, 
  className 
}: NotificationBadgeProps) {
  if (count === 0) return null;
  
  const displayCount = count > maxCount ? `${maxCount}+` : count.toString();
  
  return (
    <span
      className={cn(
        // Position
        "absolute -top-1 -right-1",
        // Enhanced size for better visibility and touch targets
        "h-5 w-5 min-w-[20px] rounded-full sm:h-4 sm:w-4 sm:min-w-[16px]",
        // High contrast colors for better accessibility
        "bg-destructive text-destructive-foreground",
        // Typography with better readability
        "text-xs font-bold leading-none sm:text-[10px]",
        // Layout
        "flex items-center justify-center",
        // Animation - real-time updates
        "animate-in fade-in-0 zoom-in-95 duration-200",
        // Enhanced accessibility with better contrast
        "ring-2 ring-background shadow-sm",
        // Custom className
        className
      )}
      aria-label={`${count} unread notification${count !== 1 ? 's' : ''}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid="notification-badge"
      title={`${count} unread notification${count !== 1 ? 's' : ''}`}
    >
      {displayCount}
    </span>
  );
}

// Export types for external use
export type { NotificationIconProps, NotificationBadgeProps };