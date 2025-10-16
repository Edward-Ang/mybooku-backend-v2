"use client";

import React, { useState, useRef, useEffect } from "react";
import { Bell, X, Trash2, Check, CheckCheck, Calendar, Clock, AlertCircle, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/contexts/notification-context";
import { InAppNotification } from "@/types/notifications";
import { WeekFilterService } from "@/lib/week-filter-service";
import { NotificationErrorBoundary } from "@/components/notification/notification-error-boundary";
import { NotificationErrorDisplay } from "@/components/notification/notification-error-display";
import {
  NotificationDialogLoading,
  ButtonLoading
} from "@/components/notification/notification-loading-states";
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from "@/components/ui/empty";
import { useNotificationOperationErrorHandling } from "@/hooks/use-notification-error-handling";
import {
  useFocusTrap,
  useKeyboardNavigation,
  useAnnouncer,
  useLiveRegion,
  ACCESSIBILITY_CONSTANTS
} from "@/lib/accessibility-utils";

interface NotificationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  businessId: string;
}

interface NotificationItemProps {
  notification: InAppNotification;
  onMarkAsRead: () => void;
  onDelete: () => void;
  isOperating?: boolean;
}

function NotificationItem({ notification, onMarkAsRead, onDelete, isOperating = false }: NotificationItemProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isMarkingRead, setIsMarkingRead] = useState(false);
  const errorHandling = useNotificationOperationErrorHandling();
  const { announce } = useAnnouncer();
  const itemRef = useRef<HTMLDivElement>(null);

  const handleMarkAsRead = async () => {
    if (notification.read || isMarkingRead) return;

    setIsMarkingRead(true);
    const result = await errorHandling.executeWithErrorHandling(async () => {
      await onMarkAsRead();
      announce(`Notification "${notification.title}" marked as read`, 'polite');
    });
    setIsMarkingRead(false);

    return result;
  };

  const handleDelete = async () => {
    if (isDeleting) return;

    setIsDeleting(true);
    const result = await errorHandling.executeWithErrorHandling(async () => {
      await onDelete();
      announce(`Notification "${notification.title}" deleted`, 'polite');
    });
    setIsDeleting(false);

    return result;
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    // Handle Enter and Space for activation
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!notification.read) {
        handleMarkAsRead();
      }
    }

    // Handle Delete key
    if (event.key === 'Delete') {
      event.preventDefault();
      handleDelete();
    }
  };

  const getNotificationIcon = (type: InAppNotification['type']) => {
    switch (type) {
      case 'booking_reminder':
        return <Clock className="h-4 w-4 text-blue-500" />;
      case 'booking_created':
        return <Calendar className="h-4 w-4 text-green-500" />;
      case 'booking_cancellation':
        return <X className="h-4 w-4 text-red-500" />;
      case 'booking_updated':
        return <Bell className="h-4 w-4 text-orange-500" />;
      case 'emergency_alert':
        return <AlertCircle className="h-4 w-4 text-red-600" />;
      case 'payment_failure':
        return <CreditCard className="h-4 w-4 text-red-500" />;
      default:
        return <Bell className="h-4 w-4 text-gray-500" />;
    }
  };

  const formatTimestamp = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      const diffInMinutes = Math.floor(diffInHours * 60);
      return diffInMinutes <= 1 ? 'Just now' : `${diffInMinutes}m ago`;
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else {
      return date.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    }
  };

  const notificationTypeLabels = {
    'booking_reminder': 'Booking reminder',
    'booking_created': 'New booking',
    'booking_cancellation': 'Booking cancelled',
    'booking_updated': 'Booking updated',
    'emergency_alert': 'Emergency alert',
    'payment_failure': 'Payment failure'
  };

  return (
    <div
      ref={itemRef}
      className={cn(
        "group relative flex items-start gap-3 p-4 rounded-lg border transition-all duration-200 overflow-hidden",
        // Enhanced touch targets for mobile
        "min-h-[44px] sm:min-h-[40px]",
        // Focus styles for keyboard navigation
        "focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
        "focus-visible:outline-none",
        notification.read
          ? "bg-background border-border/80 opacity-75"
          : "bg-accent/30 border-accent-foreground/20 hover:bg-accent/50",
        "hover:shadow-sm",
        // Touch-friendly spacing
        "touch-manipulation"
      )}
      role="article"
      aria-labelledby={`notification-${notification.id}-title`}
      aria-describedby={`notification-${notification.id}-content`}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-live="polite"
      aria-atomic="true"
    >
      {/* Notification Icon */}
      <div className="flex-shrink-0 mt-0.5">
        {getNotificationIcon(notification.type)}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-1 overflow-hidden">
        <div className="flex items-start justify-between gap-2">
          <h4
            id={`notification-${notification.id}-title`}
            className={cn(
              "text-sm font-medium leading-tight",
              notification.read ? "text-muted-foreground" : "text-foreground"
            )}
          >
            {notification.title}
          </h4>
          <div className="flex items-center gap-1 flex-shrink-0">
            {!notification.read && (
              <div
                className="w-2 h-2 bg-blue-500 rounded-full"
                aria-label="Unread notification indicator"
                role="status"
              />
            )}
          </div>
        </div>

        <p
          id={`notification-${notification.id}-content`}
          className={cn(
            "text-xs leading-relaxed line-clamp-2",
            notification.read ? "text-muted-foreground/80" : "text-muted-foreground"
          )}
        >
          {notification.message}
        </p>

        {/* Screen reader only content for context */}
        <div className="sr-only">
          <span>Notification type: {notificationTypeLabels[notification.type]}</span>
          <span>Status: {notification.read ? 'Read' : 'Unread'}</span>
          <span>Time: {formatTimestamp(notification.timestamp)}</span>
        </div>

        {/* Additional data */}
        {notification.data && (
          <div className="flex flex-wrap gap-1 mt-2">
            {notification.data.customerName && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="outline" className="text-xs px-2 py-0.5 max-w-[200px] truncate cursor-default">
                    {notification.data.customerName}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{notification.data.customerName}</p>
                </TooltipContent>
              </Tooltip>
            )}
            {notification.data.serviceName && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="outline" className="text-xs px-2 py-0.5 max-w-[200px] truncate cursor-default">
                    {notification.data.serviceName}
                  </Badge>
                </TooltipTrigger>
                <TooltipContent>
                  <p>{notification.data.serviceName}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        )}

        <div className="flex items-center justify-between mt-2">
          <span className="text-xs text-muted-foreground">
            {formatTimestamp(notification.timestamp)}
          </span>

          {/* Action buttons - shown on hover, focus, or when operating */}
          <div
            className={cn(
              "flex items-center gap-1 transition-opacity duration-200",
              "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100",
              (isDeleting || isMarkingRead || isOperating) && "opacity-100"
            )}
            role="group"
            aria-label="Notification actions"
          >
            {!notification.read && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAsRead}
                disabled={isMarkingRead || isOperating}
                className={cn(
                  "h-8 px-3 text-xs hover:bg-accent",
                  // Enhanced touch target
                  "min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[auto] sm:h-8",
                  // Focus styles
                  "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                )}
                aria-label={`Mark "${notification.title}" as read`}
                aria-describedby={`notification-${notification.id}-mark-read-help`}
              >
                <ButtonLoading isLoading={isMarkingRead}>
                  <Check className="h-3 w-3" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only ml-1">Mark read</span>
                </ButtonLoading>
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting || isOperating}
              className={cn(
                "h-8 px-3 text-xs hover:bg-destructive/10 hover:text-destructive",
                // Enhanced touch target
                "min-h-[44px] min-w-[44px] sm:min-h-[32px] sm:min-w-[auto] sm:h-8",
                // Focus styles
                "focus-visible:ring-2 focus-visible:ring-destructive focus-visible:ring-offset-1"
              )}
              aria-label={`Delete "${notification.title}" notification`}
              aria-describedby={`notification-${notification.id}-delete-help`}
            >
              <ButtonLoading isLoading={isDeleting}>
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only ml-1">Delete</span>
              </ButtonLoading>
            </Button>
          </div>

          {/* Hidden help text for screen readers */}
          <div className="sr-only">
            <div id={`notification-${notification.id}-mark-read-help`}>
              Press Enter or Space to mark this notification as read
            </div>
            <div id={`notification-${notification.id}-delete-help`}>
              Press Delete key or click to remove this notification
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}



export function NotificationDialog({ isOpen, onClose, businessId }: NotificationDialogProps) {
  // Use the notification context
  const {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    setDialogOpen,
    load,
    refresh,
    subscribe
  } = useNotifications(businessId);

  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const errorHandling = useNotificationOperationErrorHandling();
  const { announce } = useAnnouncer();
  const { updateLiveRegion } = useLiveRegion(ACCESSIBILITY_CONSTANTS.LIVE_REGION_IDS.NOTIFICATION_STATUS);

  // Refs for accessibility
  const dialogRef = useRef<HTMLDivElement>(null);
  const notificationListRef = useRef<HTMLDivElement>(null);

  // Focus trap for dialog
  useFocusTrap(isOpen, dialogRef as React.RefObject<HTMLElement>);

  // Keyboard navigation for notification list
  useKeyboardNavigation(notificationListRef as React.RefObject<HTMLElement>, {
    orientation: 'vertical',
    onEscape: onClose,
    enableHomeEnd: true
  });

  // Filter to current week notifications (should already be filtered by context)
  const currentWeekNotifications = notifications.filter(notification =>
    WeekFilterService.isTimestampInCurrentWeek(notification.timestamp)
  );
  const weekRange = WeekFilterService.getCurrentWeek();
  const weekRangeString = WeekFilterService.getWeekRangeString(weekRange);

  const handleMarkAllAsRead = async () => {
    if (unreadCount === 0 || isMarkingAllRead) return;

    setIsMarkingAllRead(true);
    const result = await errorHandling.executeWithErrorHandling(async () => {
      await markAllAsRead();
      announce(`All ${unreadCount} notifications marked as read`, 'polite');
      updateLiveRegion(`All notifications marked as read`);
    });
    setIsMarkingAllRead(false);

    return result;
  };

  const handleMarkAsRead = async (notificationId: string) => {
    return await errorHandling.executeWithErrorHandling(async () => {
      await markAsRead(notificationId);
    });
  };

  const handleDeleteNotification = async (notificationId: string) => {
    return await errorHandling.executeWithErrorHandling(async () => {
      await deleteNotification(notificationId);
    });
  };

  // Handle dialog open/close state for polling
  useEffect(() => {
    setDialogOpen(isOpen);
  }, [isOpen, setDialogOpen]);

  // Lazy-load notifications when dialog opens, and refresh on reopen
  const hasLoadedRef = useRef(false);
  useEffect(() => {
    if (!isOpen) return;
    if (!hasLoadedRef.current) {
      hasLoadedRef.current = true;
      load();
    } else {
      // Refresh on subsequent opens
      refresh();
    }
  }, [isOpen, load, refresh]);

  // Subscribe for incremental updates while dialog is open
  useEffect(() => {
    if (!isOpen) return;
    const cleanup = subscribe();
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [isOpen, subscribe]);

  // Announce status changes
  useEffect(() => {
    if (isOpen) {
      const message = currentWeekNotifications.length === 0
        ? 'No notifications for this week'
        : `${currentWeekNotifications.length} notifications, ${unreadCount} unread`;
      updateLiveRegion(message);
    }
  }, [isOpen, currentWeekNotifications.length, unreadCount, updateLiveRegion]);

  return (
    <NotificationErrorBoundary context="Notification Dialog" enableRecovery>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent
          ref={dialogRef}
          className="sm:max-w-md max-h-[85vh] flex flex-col p-0 overflow-hidden"
          aria-labelledby="notification-dialog-title"
          aria-describedby="notification-dialog-description"
          role="dialog"
          aria-modal="true"
        >
          {/* Error Display */}
          {errorHandling.hasError && (
            <div className="px-6 pt-4">
              <NotificationErrorDisplay
                error={errorHandling.error}
                onRetry={errorHandling.retry}
                onDismiss={errorHandling.clearError}
                compact
                context="Loading notifications"
              />
            </div>
          )}

          {/* Header */}
          <DialogHeader className="px-6 pt-6 pb-4 border-b">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-foreground" aria-hidden="true" />
                <DialogTitle id="notification-dialog-title" className="text-lg font-semibold">
                  Notifications
                </DialogTitle>
                {unreadCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="ml-2"
                    aria-label={`${unreadCount} unread notifications`}
                  >
                    {unreadCount}
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between mt-2">
              <DialogDescription
                id="notification-dialog-description"
                className="text-sm text-muted-foreground"
              >
                {weekRangeString}
              </DialogDescription>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => refresh()}
                  disabled={isLoading}
                  className={cn(
                    "text-xs h-8 px-3",
                    "min-h-[44px] sm:min-h-[32px] sm:h-8",
                    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                  )}
                  aria-label="Refresh notifications"
                >
                  Refresh
                </Button>

                {unreadCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleMarkAllAsRead}
                    disabled={isMarkingAllRead || isLoading}
                    className={cn(
                      "text-xs h-8 px-3",
                      // Enhanced touch target
                      "min-h-[44px] sm:min-h-[32px] sm:h-8",
                      // Focus styles
                      "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                    )}
                    aria-label={`Mark all ${unreadCount} notifications as read`}
                    aria-describedby="mark-all-read-help"
                  >
                    <ButtonLoading isLoading={isMarkingAllRead} loadingText="Marking...">
                      <CheckCheck className="h-3 w-3 mr-1.5" aria-hidden="true" />
                      Mark all read
                    </ButtonLoading>
                  </Button>
                )}
              </div>
            </div>

            {/* Hidden help text */}
            <div className="sr-only">
              <div id="mark-all-read-help">
                This will mark all {unreadCount} unread notifications as read
              </div>
            </div>
          </DialogHeader>

          {/* Content */}
          <div className="flex-1 overflow-y-auto px-6 py-4 scroll-smooth">
            {isLoading ? (
              <NotificationDialogLoading />
            ) : currentWeekNotifications.length === 0 ? (
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <Bell className="h-6 w-6" />
                  </EmptyMedia>
                  <EmptyTitle>No notifications this week</EmptyTitle>
                  <EmptyDescription>
                    You're all caught up! <br /> No new notifications for {weekRangeString}.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            ) : (
              <div
                ref={notificationListRef}
                className="space-y-3"
                role="list"
                aria-label={`${currentWeekNotifications.length} notifications for ${weekRangeString}`}
                aria-live="polite"
                aria-relevant="additions removals"
              >
                {currentWeekNotifications.map((notification, index) => (
                  <div
                    key={notification.id}
                    role="listitem"
                    aria-setsize={currentWeekNotifications.length}
                    aria-posinset={index + 1}
                  >
                    <NotificationItem
                      notification={notification}
                      onMarkAsRead={() => handleMarkAsRead(notification.id)}
                      onDelete={() => handleDeleteNotification(notification.id)}
                      isOperating={isMarkingAllRead}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Footer with summary */}
          {currentWeekNotifications.length > 0 && (
            <div className="px-6 py-3 border-t bg-accent/20">
              <p
                className="text-xs text-muted-foreground text-center"
                role="status"
                aria-live="polite"
                aria-atomic="true"
              >
                {currentWeekNotifications.length} notification{currentWeekNotifications.length !== 1 ? 's' : ''} this week
                {unreadCount > 0 && ` • ${unreadCount} unread`}
              </p>
            </div>
          )}

          {/* Keyboard shortcuts help (hidden by default, shown on focus) */}
          <div className="sr-only focus-within:not-sr-only focus-within:fixed focus-within:bottom-4 focus-within:right-4 focus-within:bg-background focus-within:border focus-within:rounded-lg focus-within:p-4 focus-within:shadow-lg focus-within:z-50">
            <h3 className="font-medium mb-2">Keyboard Shortcuts</h3>
            <ul className="text-sm space-y-1">
              <li><kbd className="px-1 py-0.5 bg-muted rounded text-xs">↑↓</kbd> Navigate notifications</li>
              <li><kbd className="px-1 py-0.5 bg-muted rounded text-xs">Enter/Space</kbd> Mark as read</li>
              <li><kbd className="px-1 py-0.5 bg-muted rounded text-xs">Delete</kbd> Delete notification</li>
              <li><kbd className="px-1 py-0.5 bg-muted rounded text-xs">Escape</kbd> Close dialog</li>
              <li><kbd className="px-1 py-0.5 bg-muted rounded text-xs">Home/End</kbd> First/Last notification</li>
            </ul>
          </div>
        </DialogContent>
      </Dialog>
    </NotificationErrorBoundary>
  );
}