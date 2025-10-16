/**
 * Notification Error Recovery Component
 * Provides user-friendly error messages and recovery options for notification failures
 */

"use client";

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { 
  AlertTriangle, 
  RefreshCw, 
  Settings, 
  Mail, 
  Bell, 
  BellOff,
  CheckCircle,
  XCircle,
  Info,
  ExternalLink
} from 'lucide-react';
import { toast } from 'sonner';
import { notificationErrorHandler } from '@/lib/notifications/error-handler';
import { fallbackNotificationService } from '@/lib/notifications/fallback-service';
import { PushNotificationService } from '@/lib/push-notification.service';
import { ERROR_CODES } from '@/lib/notifications/constants';

interface NotificationErrorRecoveryProps {
  error?: string | null;
  onRetry?: () => void;
  onDismiss?: () => void;
  showFallbackStatus?: boolean;
}

interface ErrorRecoveryAction {
  label: string;
  action: () => Promise<void>;
  icon: React.ReactNode;
  variant?: 'default' | 'destructive' | 'outline' | 'secondary';
}

interface FallbackMethodStatus {
  name: string;
  key: string;
  available: boolean;
  active: boolean;
  priority: number;
}

export function NotificationErrorRecovery({
  error,
  onRetry,
  onDismiss,
  showFallbackStatus = true
}: NotificationErrorRecoveryProps) {
  const [isRecovering, setIsRecovering] = useState(false);
  const [fallbackMethods, setFallbackMethods] = useState<FallbackMethodStatus[]>([]);
  const [notificationStatus, setNotificationStatus] = useState<{
    supported: boolean;
    permission: NotificationPermission;
    serviceWorkerRegistered: boolean;
    subscribed: boolean;
  } | null>(null);

  // Load fallback methods status
  useEffect(() => {
    const loadFallbackStatus = () => {
      const methods = fallbackNotificationService.getMethodStatus();
      setFallbackMethods(methods);
    };

    loadFallbackStatus();
    
    // Refresh status every 5 seconds
    const interval = setInterval(loadFallbackStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  // Load notification status
  useEffect(() => {
    const loadNotificationStatus = async () => {
      try {
        const status = await PushNotificationService.checkNotificationStatus();
        setNotificationStatus(status);
      } catch (error) {
        console.warn('Failed to check notification status:', error);
      }
    };

    loadNotificationStatus();
  }, [error]);

  // Get error-specific recovery actions
  const getRecoveryActions = (errorMessage: string): ErrorRecoveryAction[] => {
    const actions: ErrorRecoveryAction[] = [];

    if (errorMessage.includes('permission') || errorMessage.includes('denied')) {
      actions.push({
        label: 'Enable Notifications',
        action: async () => {
          await handlePermissionRecovery();
        },
        icon: <Bell className="h-4 w-4" />,
        variant: 'default'
      });

      actions.push({
        label: 'Browser Settings',
        action: async () => {
          showBrowserInstructions();
        },
        icon: <Settings className="h-4 w-4" />,
        variant: 'outline'
      });
    }

    if (errorMessage.includes('service worker') || errorMessage.includes('registration')) {
      actions.push({
        label: 'Retry Registration',
        action: async () => {
          await handleServiceWorkerRecovery();
        },
        icon: <RefreshCw className="h-4 w-4" />,
        variant: 'default'
      });
    }

    if (errorMessage.includes('network') || errorMessage.includes('sync')) {
      actions.push({
        label: 'Retry Connection',
        action: async () => {
          await handleNetworkRecovery();
        },
        icon: <RefreshCw className="h-4 w-4" />,
        variant: 'default'
      });
    }

    // Always provide fallback options
    actions.push({
      label: 'Use Email Alerts',
      action: async () => {
        await handleEmailFallback();
      },
      icon: <Mail className="h-4 w-4" />,
      variant: 'secondary'
    });

    // General retry action
    if (onRetry) {
      actions.push({
        label: 'Try Again',
        action: async () => {
          onRetry();
        },
        icon: <RefreshCw className="h-4 w-4" />,
        variant: 'outline'
      });
    }

    return actions;
  };

  // Handle permission recovery
  const handlePermissionRecovery = async () => {
    setIsRecovering(true);
    try {
      const permission = await PushNotificationService.requestPermission();
      if (permission === 'granted') {
        toast.success('Notifications enabled successfully!');
        onDismiss?.();
      } else {
        toast.error('Permission was denied. Please check your browser settings.');
      }
    } catch (error) {
      toast.error('Failed to enable notifications. Please try manually in browser settings.');
    } finally {
      setIsRecovering(false);
    }
  };

  // Handle service worker recovery
  const handleServiceWorkerRecovery = async () => {
    setIsRecovering(true);
    try {
      const service = PushNotificationService.getInstance();
      await service.registerServiceWorker();
      toast.success('Service worker registered successfully!');
      onDismiss?.();
    } catch (error) {
      toast.error('Failed to register service worker. Using fallback methods.');
    } finally {
      setIsRecovering(false);
    }
  };

  // Handle network recovery
  const handleNetworkRecovery = async () => {
    setIsRecovering(true);
    try {
      // Trigger a sync request
      window.dispatchEvent(new CustomEvent('notification-retry-request'));
      toast.success('Attempting to reconnect...');
      
      // Wait a moment then check if it worked
      setTimeout(() => {
        setIsRecovering(false);
        toast.info('If connection is restored, notifications will resume automatically.');
      }, 2000);
    } catch (error) {
      toast.error('Connection retry failed. Working in offline mode.');
      setIsRecovering(false);
    }
  };

  // Handle email fallback
  const handleEmailFallback = async () => {
    setIsRecovering(true);
    try {
      await fallbackNotificationService.setMethodEnabled('email', true);
      toast.success('Email notifications enabled as backup.');
      onDismiss?.();
    } catch (error) {
      toast.error('Failed to enable email notifications.');
    } finally {
      setIsRecovering(false);
    }
  };

  // Show browser-specific instructions
  const showBrowserInstructions = () => {
    const userAgent = navigator.userAgent.toLowerCase();
    let instructions = '';

    if (userAgent.includes('chrome')) {
      instructions = 'Click the lock icon in the address bar, then select "Allow" for notifications.';
    } else if (userAgent.includes('firefox')) {
      instructions = 'Click the shield icon in the address bar, then allow notifications.';
    } else if (userAgent.includes('safari')) {
      instructions = 'Go to Safari > Preferences > Websites > Notifications and allow this site.';
    } else {
      instructions = 'Check your browser settings to enable notifications for this site.';
    }

    toast.info('Enable Notifications', {
      description: instructions,
      duration: 10000,
      action: {
        label: 'Learn More',
        onClick: () => {
          window.open('https://support.google.com/chrome/answer/3220216', '_blank');
        }
      }
    });
  };

  // Get error severity
  const getErrorSeverity = (errorMessage: string): 'error' | 'warning' | 'info' => {
    if (errorMessage.includes('denied') || errorMessage.includes('not supported')) {
      return 'error';
    }
    if (errorMessage.includes('network') || errorMessage.includes('sync')) {
      return 'warning';
    }
    return 'info';
  };

  // Get status icon
  const getStatusIcon = (active: boolean, available: boolean) => {
    if (active) return <CheckCircle className="h-4 w-4 text-green-500" />;
    if (available) return <Info className="h-4 w-4 text-blue-500" />;
    return <XCircle className="h-4 w-4 text-red-500" />;
  };

  if (!error) return null;

  const severity = getErrorSeverity(error);
  const recoveryActions = getRecoveryActions(error);

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-orange-500" />
          <CardTitle>Notification Issue Detected</CardTitle>
        </div>
        <CardDescription>
          We've detected an issue with notifications. Here are some ways to fix it.
        </CardDescription>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Error Alert */}
        <Alert variant={severity === 'error' ? 'destructive' : 'default'}>
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>
            {severity === 'error' ? 'Error' : severity === 'warning' ? 'Warning' : 'Information'}
          </AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>

        {/* Recovery Actions */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Recovery Options</h4>
          <div className="flex flex-wrap gap-2">
            {recoveryActions.map((action, index) => (
              <Button
                key={index}
                variant={action.variant || 'default'}
                size="sm"
                onClick={action.action}
                disabled={isRecovering}
                className="flex items-center gap-2"
              >
                {isRecovering ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  action.icon
                )}
                {action.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Notification Status */}
        {notificationStatus && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">System Status</h4>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex items-center justify-between">
                <span>Browser Support:</span>
                <Badge variant={notificationStatus.supported ? 'default' : 'destructive'}>
                  {notificationStatus.supported ? 'Yes' : 'No'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Permission:</span>
                <Badge variant={
                  notificationStatus.permission === 'granted' ? 'default' : 
                  notificationStatus.permission === 'denied' ? 'destructive' : 'secondary'
                }>
                  {notificationStatus.permission}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Service Worker:</span>
                <Badge variant={notificationStatus.serviceWorkerRegistered ? 'default' : 'destructive'}>
                  {notificationStatus.serviceWorkerRegistered ? 'Active' : 'Inactive'}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span>Push Subscription:</span>
                <Badge variant={notificationStatus.subscribed ? 'default' : 'secondary'}>
                  {notificationStatus.subscribed ? 'Active' : 'Inactive'}
                </Badge>
              </div>
            </div>
          </div>
        )}

        {/* Fallback Methods Status */}
        {showFallbackStatus && fallbackMethods.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Backup Methods</h4>
            <div className="space-y-1">
              {fallbackMethods.map((method) => (
                <div key={method.key} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(method.active, method.available)}
                    <span>{method.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      Priority {method.priority}
                    </Badge>
                    {method.active && (
                      <Badge variant="default" className="text-xs">
                        Active
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dismiss Button */}
        {onDismiss && (
          <div className="flex justify-end pt-2">
            <Button variant="ghost" size="sm" onClick={onDismiss}>
              Dismiss
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default NotificationErrorRecovery;