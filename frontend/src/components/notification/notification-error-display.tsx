/**
 * Notification Error Display Component
 * User-friendly error messages and recovery options for notification failures
 */

"use client";

import React, { useState } from 'react';
import { 
  AlertTriangle, 
  RefreshCw, 
  X, 
  Info, 
  AlertCircle,
  CheckCircle,
  WifiOff,
  Shield,
  Settings,
  ExternalLink
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { cn } from '@/lib/utils';
import { NotificationError, NOTIFICATION_ERROR_CODES } from '@/lib/notification-error-handler';

interface NotificationErrorDisplayProps {
  error: NotificationError | string | null;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
  compact?: boolean;
  showDetails?: boolean;
  context?: string;
}

interface ErrorAction {
  label: string;
  action: () => void;
  icon: React.ReactNode;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary';
  disabled?: boolean;
}

export function NotificationErrorDisplay({
  error,
  onRetry,
  onDismiss,
  className,
  compact = false,
  showDetails = false,
  context,
}: NotificationErrorDisplayProps) {
  const [isRetrying, setIsRetrying] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  if (!error) return null;

  // Parse error if it's a string
  const parsedError: NotificationError = typeof error === 'string' 
    ? {
        code: NOTIFICATION_ERROR_CODES.UNKNOWN_ERROR,
        message: 'Error',
        details: error,
        severity: 'medium',
        retryable: true,
      }
    : error;

  // Get error icon based on code and severity
  const getErrorIcon = () => {
    switch (parsedError.code) {
      case NOTIFICATION_ERROR_CODES.NETWORK_ERROR:
      case NOTIFICATION_ERROR_CODES.CONNECTION_TIMEOUT:
        return <WifiOff className="h-4 w-4" />;
      case NOTIFICATION_ERROR_CODES.UNAUTHORIZED:
      case NOTIFICATION_ERROR_CODES.PERMISSION_DENIED:
        return <Shield className="h-4 w-4" />;
      case NOTIFICATION_ERROR_CODES.SERVER_UNAVAILABLE:
        return <AlertTriangle className="h-4 w-4" />;
      default:
        return parsedError.severity === 'critical' || parsedError.severity === 'high'
          ? <AlertCircle className="h-4 w-4" />
          : <Info className="h-4 w-4" />;
    }
  };

  // Get alert variant based on severity
  const getAlertVariant = (): 'default' | 'destructive' => {
    return parsedError.severity === 'critical' || parsedError.severity === 'high'
      ? 'destructive'
      : 'default';
  };

  // Get severity badge color
  const getSeverityBadgeVariant = () => {
    switch (parsedError.severity) {
      case 'critical':
        return 'destructive';
      case 'high':
        return 'destructive';
      case 'medium':
        return 'secondary';
      case 'low':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  // Get recovery actions based on error code
  const getRecoveryActions = (): ErrorAction[] => {
    const actions: ErrorAction[] = [];

    // Retry action (if retryable and callback provided)
    if (parsedError.retryable && onRetry) {
      actions.push({
        label: isRetrying ? 'Retrying...' : 'Try Again',
        action: async () => {
          setIsRetrying(true);
          try {
            await onRetry();
          } finally {
            setIsRetrying(false);
          }
        },
        icon: <RefreshCw className={cn("h-4 w-4", isRetrying && "animate-spin")} />,
        variant: 'default',
        disabled: isRetrying,
      });
    }

    // Specific actions based on error code
    switch (parsedError.code) {
      case NOTIFICATION_ERROR_CODES.UNAUTHORIZED:
      case NOTIFICATION_ERROR_CODES.TOKEN_EXPIRED:
        actions.push({
          label: 'Sign In Again',
          action: () => {
            window.location.href = '/auth/login';
          },
          icon: <ExternalLink className="h-4 w-4" />,
          variant: 'outline',
        });
        break;

      case NOTIFICATION_ERROR_CODES.PERMISSION_DENIED:
        actions.push({
          label: 'Check Permissions',
          action: () => {
            // Open browser notification settings
            if ('Notification' in window) {
              Notification.requestPermission();
            }
          },
          icon: <Settings className="h-4 w-4" />,
          variant: 'outline',
        });
        break;

      case NOTIFICATION_ERROR_CODES.NETWORK_ERROR:
        actions.push({
          label: 'Check Connection',
          action: () => {
            // Trigger a connectivity check
            window.dispatchEvent(new Event('online'));
          },
          icon: <WifiOff className="h-4 w-4" />,
          variant: 'outline',
        });
        break;
    }

    return actions;
  };

  const recoveryActions = getRecoveryActions();

  // Compact display for inline errors
  if (compact) {
    return (
      <Alert variant={getAlertVariant()} className={cn("border-l-4", className)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {getErrorIcon()}
            <div>
              <AlertTitle className="text-sm font-medium">
                {context ? `${context}: ${parsedError.message}` : parsedError.message}
              </AlertTitle>
              {parsedError.details && (
                <AlertDescription className="text-xs mt-1">
                  {parsedError.details}
                </AlertDescription>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-1">
            {recoveryActions.slice(0, 1).map((action, index) => (
              <Button
                key={index}
                variant="ghost"
                size="sm"
                onClick={action.action}
                disabled={action.disabled}
                className="h-6 px-2"
              >
                {action.icon}
                <span className="sr-only">{action.label}</span>
              </Button>
            ))}
            
            {onDismiss && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onDismiss}
                className="h-6 px-2"
              >
                <X className="h-3 w-3" />
                <span className="sr-only">Dismiss</span>
              </Button>
            )}
          </div>
        </div>
      </Alert>
    );
  }

  // Full display for dedicated error states
  return (
    <Card className={cn("w-full", className)}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2">
            {getErrorIcon()}
            <div>
              <CardTitle className="text-base">
                {context ? `${context}: ${parsedError.message}` : parsedError.message}
              </CardTitle>
              {parsedError.details && (
                <CardDescription className="mt-1">
                  {parsedError.details}
                </CardDescription>
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Badge variant={getSeverityBadgeVariant()} className="text-xs">
              {parsedError.severity}
            </Badge>
            {onDismiss && (
              <Button
                variant="ghost"
                size="sm"
                onClick={onDismiss}
                className="h-6 w-6 p-0"
              >
                <X className="h-3 w-3" />
                <span className="sr-only">Dismiss</span>
              </Button>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Recovery Actions */}
        {recoveryActions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {recoveryActions.map((action, index) => (
              <Button
                key={index}
                variant={action.variant || 'default'}
                size="sm"
                onClick={action.action}
                disabled={action.disabled}
                className="flex items-center gap-2"
              >
                {action.icon}
                {action.label}
              </Button>
            ))}
          </div>
        )}

        {/* Advanced Details */}
        {showDetails && (
          <Collapsible open={showAdvanced} onOpenChange={setShowAdvanced}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="text-xs">
                <Info className="h-3 w-3 mr-1" />
                {showAdvanced ? 'Hide' : 'Show'} Technical Details
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2">
              <div className="bg-muted/50 rounded-md p-3 text-xs space-y-2">
                <div>
                  <span className="font-medium">Error Code:</span> {parsedError.code}
                </div>
                <div>
                  <span className="font-medium">Severity:</span> {parsedError.severity}
                </div>
                <div>
                  <span className="font-medium">Retryable:</span> {parsedError.retryable ? 'Yes' : 'No'}
                </div>
                {context && (
                  <div>
                    <span className="font-medium">Context:</span> {context}
                  </div>
                )}
                <div>
                  <span className="font-medium">Timestamp:</span> {new Date().toLocaleString()}
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}

        {/* Help Text */}
        <div className="text-xs text-muted-foreground">
          {parsedError.retryable ? (
            "This error may be temporary. Try the actions above or wait a moment and try again."
          ) : (
            "This error requires manual intervention. Please follow the suggested actions or contact support."
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// Specialized error displays for common scenarios
export function NetworkErrorDisplay({ onRetry, onDismiss }: { onRetry?: () => void; onDismiss?: () => void }) {
  return (
    <NotificationErrorDisplay
      error={{
        code: NOTIFICATION_ERROR_CODES.NETWORK_ERROR,
        message: 'Connection Lost',
        details: 'Unable to connect to the notification service. Please check your internet connection.',
        severity: 'medium',
        retryable: true,
      }}
      onRetry={onRetry}
      onDismiss={onDismiss}
      compact
    />
  );
}

export function PermissionErrorDisplay({ onRetry, onDismiss }: { onRetry?: () => void; onDismiss?: () => void }) {
  return (
    <NotificationErrorDisplay
      error={{
        code: NOTIFICATION_ERROR_CODES.PERMISSION_DENIED,
        message: 'Permission Required',
        details: 'Notification permissions are required to receive updates. Please enable them in your browser settings.',
        severity: 'high',
        retryable: false,
      }}
      onRetry={onRetry}
      onDismiss={onDismiss}
    />
  );
}

export function ServerErrorDisplay({ onRetry, onDismiss }: { onRetry?: () => void; onDismiss?: () => void }) {
  return (
    <NotificationErrorDisplay
      error={{
        code: NOTIFICATION_ERROR_CODES.SERVER_UNAVAILABLE,
        message: 'Service Unavailable',
        details: 'The notification service is temporarily unavailable. Please try again in a few minutes.',
        severity: 'high',
        retryable: true,
      }}
      onRetry={onRetry}
      onDismiss={onDismiss}
      showDetails
    />
  );
}