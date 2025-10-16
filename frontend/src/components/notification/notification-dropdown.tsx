"use client";

import React, { useState, useRef, useEffect } from "react";
import { Bell, Trash2, Check, CheckCheck, Calendar, Clock, AlertCircle, X, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useNotifications } from "@/contexts/notification-context";
import { InAppNotification } from "@/types/notifications";
import { WeekFilterService } from "@/lib/week-filter-service";
import { NotificationErrorBoundary } from "@/components/notification/notification-error-boundary";
import { NotificationErrorDisplay } from "@/components/notification/notification-error-display";
import { NotificationIcon } from "@/components/notification/notification-icon";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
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
import { useAnnouncer, useLiveRegion, ACCESSIBILITY_CONSTANTS } from "@/lib/accessibility-utils";
import { useRouter } from "next/navigation";

interface NotificationDropdownProps {
  businessId: string;
}

interface NotificationItemProps {
  notification: InAppNotification;
  onMarkAsRead: () => void;
  onDelete: () => void;
  isOperating?: boolean;
  onNavigate?: (link: string) => void;
}

function NotificationItem({ notification, onMarkAsRead, onDelete, isOperating = false, onNavigate }: NotificationItemProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [isMarkingRead, setIsMarkingRead] = useState(false);
  const errorHandling = useNotificationOperationErrorHandling();
  const { announce } = useAnnouncer();

  const hasLink = !!notification.data?.link;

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
        return <CreditCard className="h-4 w-4 text-amber-600" />;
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

  const handleNotificationClick = () => {
    if (hasLink && onNavigate && notification.data?.link) {
      onNavigate(notification.data.link);
      if (!notification.read) {
        handleMarkAsRead();
      }
    }
  };

  return (
    <div
      className={cn(
        "group relative flex items-start gap-3 p-3 rounded-lg border transition-all duration-200 overflow-hidden",
        notification.read
          ? "bg-background border-border/80 opacity-75"
          : "bg-accent/30 border-accent-foreground/20 hover:bg-accent/50",
        "hover:shadow-sm",
        hasLink && "cursor-pointer"
      )}
      role="article"
      aria-labelledby={`notification-${notification.id}-title`}
      aria-describedby={`notification-${notification.id}-content`}
      onClick={handleNotificationClick}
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

        {/* Additional data */}
        {notification.data && (
          <div className="flex flex-wrap gap-1 mt-2 overflow-hidden">
            {notification.data.customerName && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Badge variant="outline" className="text-xs px-2 py-0.5 max-w-[120px] truncate cursor-default">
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
                  <Badge variant="outline" className="text-xs px-2 py-0.5 max-w-[120px] truncate cursor-default">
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

          {/* Action buttons */}
          <div
            className={cn(
              "flex items-center gap-1 transition-opacity duration-200",
              "opacity-0 group-hover:opacity-100",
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
                className="h-7 px-2 text-xs hover:bg-accent"
                aria-label={`Mark "${notification.title}" as read`}
              >
                <ButtonLoading isLoading={isMarkingRead}>
                  <Check className="h-3 w-3" aria-hidden="true" />
                </ButtonLoading>
              </Button>
            )}

            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              disabled={isDeleting || isOperating}
              className="h-7 px-2 text-xs hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Delete "${notification.title}" notification`}
            >
              <ButtonLoading isLoading={isDeleting}>
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </ButtonLoading>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function NotificationDropdown({ businessId }: NotificationDropdownProps) {
  const router = useRouter();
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

  const [isOpen, setIsOpen] = useState(false);
  const [isMarkingAllRead, setIsMarkingAllRead] = useState(false);
  const errorHandling = useNotificationOperationErrorHandling();
  const { announce } = useAnnouncer();
  const { updateLiveRegion } = useLiveRegion(ACCESSIBILITY_CONSTANTS.LIVE_REGION_IDS.NOTIFICATION_STATUS);

  // Filter to current week notifications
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

  const handleNavigate = (link: string) => {
    setIsOpen(false);
    router.push(link);
  };

  // Handle dropdown open/close state for polling
  useEffect(() => {
    setDialogOpen(isOpen);
  }, [isOpen, setDialogOpen]);

  // Lazy-load notifications when dropdown opens
  const hasLoadedRef = useRef(false);
  useEffect(() => {
    if (!isOpen) return;
    if (!hasLoadedRef.current) {
      hasLoadedRef.current = true;
      load();
    } else {
      refresh();
    }
  }, [isOpen, load, refresh]);

  // Subscribe for incremental updates while dropdown is open
  useEffect(() => {
    if (!isOpen) return;
    const cleanup = subscribe();
    return () => {
      if (typeof cleanup === 'function') cleanup();
    };
  }, [isOpen, subscribe]);

  return (
    <NotificationErrorBoundary context="Notification Dropdown" enableRecovery>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <div>
            <NotificationIcon
              businessId={businessId}
              onClick={() => setIsOpen(!isOpen)}
            />
          </div>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-[380px] p-0 flex flex-col max-h-[520px]"
          sideOffset={8}
        >
          {/* Error Display */}
          {errorHandling.hasError && (
            <div className="p-4 border-b">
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
          <div className="sticky top-0 z-10 px-4 py-3 border-b bg-popover">
            <div className="flex items-center justify-between my-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-foreground" aria-hidden="true" />
                <h3 className="text-sm font-semibold">Notifications</h3>
                {unreadCount > 0 && (
                  <Badge
                    variant="secondary"
                    className="h-5 px-1.5 text-xs"
                    aria-label={`${unreadCount} unread notifications`}
                  >
                    {unreadCount}
                  </Badge>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {weekRangeString}
              </p>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => refresh()}
                  disabled={isLoading}
                  className="text-xs h-7 px-2"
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
                    className="text-xs h-7 px-2"
                    aria-label={`Mark all ${unreadCount} notifications as read`}
                  >
                    <ButtonLoading isLoading={isMarkingAllRead}>
                      <CheckCheck className="h-3 w-3 mr-1" aria-hidden="true" />
                      Mark all
                    </ButtonLoading>
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Content */}
          <ScrollArea className="flex-1 overflow-y-auto">
            <div className="p-4">
              {isLoading ? (
                <NotificationDialogLoading />
              ) : currentWeekNotifications.length === 0 ? (
                <Empty className="py-8">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <Bell className="h-6 w-6" />
                    </EmptyMedia>
                    <EmptyTitle>No notifications</EmptyTitle>
                    <EmptyDescription>
                      You're all caught up!<br /> No new notifications for {weekRangeString}.
                    </EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <div className="space-y-2" role="list">
                  {currentWeekNotifications.map((notification) => (
                    <div key={notification.id} role="listitem">
                      <NotificationItem
                        notification={notification}
                        onMarkAsRead={() => handleMarkAsRead(notification.id)}
                        onDelete={() => handleDeleteNotification(notification.id)}
                        onNavigate={handleNavigate}
                        isOperating={isMarkingAllRead}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Footer */}
          {currentWeekNotifications.length > 0 && (
            <div className="sticky bottom-0 z-10 px-4 py-2 border-t bg-accent/20 backdrop-blur-sm">
              <p className="text-xs text-muted-foreground text-center">
                {currentWeekNotifications.length} notification{currentWeekNotifications.length !== 1 ? 's' : ''} this week
                {unreadCount > 0 && ` • ${unreadCount} unread`}
              </p>
            </div>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </NotificationErrorBoundary>
  );
}
