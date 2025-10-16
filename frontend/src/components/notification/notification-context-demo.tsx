/**
 * Notification Context Demo Component
 * Demonstrates the new per-business notification context functionality
 */

"use client";

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bell, Settings, Trash2, Check, RefreshCw } from 'lucide-react';
import { 
  useNotificationContext,
  useNotifications,
  useNotificationPreferences,
  useCurrentWeekNotifications,
  useNotificationBadges
} from '@/contexts/notification-context';
import { BusinessNotificationPreferences } from '@/types/notifications';

export function NotificationContextDemo() {
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>('business-1');
  const context = useNotificationContext();
  const notifications = useNotifications(selectedBusinessId);
  const preferences = useNotificationPreferences(selectedBusinessId);
  const weekNotifications = useCurrentWeekNotifications(selectedBusinessId);
  const badges = useNotificationBadges();

  const businesses = [
    { id: 'business-1', name: 'Acme Salon' },
    { id: 'business-2', name: 'Beauty Studio' },
    { id: 'business-3', name: 'Wellness Center' },
  ];

  const handleSwitchBusiness = (businessId: string) => {
    setSelectedBusinessId(businessId);
    context.switchBusiness(businessId);
  };

  const handleUpdatePreferences = async (updates: Partial<BusinessNotificationPreferences>) => {
    try {
      await preferences.updatePreferences(updates);
    } catch (error) {
      console.error('Failed to update preferences:', error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-2">In-App Notification System Demo</h1>
        <p className="text-muted-foreground">
          Demonstrates per-business notification state management with current week filtering
        </p>
      </div>

      {/* Business Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="h-5 w-5" />
            Business Selection
          </CardTitle>
          <CardDescription>
            Switch between businesses to see isolated notification states
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            {businesses.map((business) => (
              <Button
                key={business.id}
                variant={selectedBusinessId === business.id ? 'default' : 'outline'}
                onClick={() => handleSwitchBusiness(business.id)}
                className="relative"
              >
                {business.name}
                {badges.getBadgeCount(business.id) > 0 && (
                  <Badge 
                    variant="destructive" 
                    className="absolute -top-2 -right-2 h-5 w-5 p-0 flex items-center justify-center text-xs"
                  >
                    {badges.getBadgeCount(business.id)}
                  </Badge>
                )}
              </Button>
            ))}
          </div>
          <div className="mt-4 text-sm text-muted-foreground">
            Current Business: <strong>{context.currentBusinessId || 'None'}</strong>
          </div>
        </CardContent>
      </Card>

      {/* Notification Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total Notifications</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{notifications.notifications.length}</div>
            <p className="text-xs text-muted-foreground">Current week only</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Unread Count</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{notifications.unreadCount}</div>
            <p className="text-xs text-muted-foreground">Needs attention</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Week Range</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm font-medium">{weekNotifications.weekRangeString}</div>
            <p className="text-xs text-muted-foreground">Current week filter</p>
          </CardContent>
        </Card>
      </div>

      {/* Notification Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notification Actions
          </CardTitle>
          <CardDescription>
            Test notification operations for the selected business
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 flex-wrap">
            <Button
              onClick={() => notifications.refresh()}
              disabled={notifications.isLoading}
              variant="outline"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${notifications.isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>

            <Button
              onClick={() => notifications.markAllAsRead()}
              disabled={notifications.unreadCount === 0}
              variant="outline"
            >
              <Check className="h-4 w-4 mr-2" />
              Mark All Read
            </Button>

            <Button
              onClick={() => context.loadNotifications(selectedBusinessId)}
              variant="outline"
            >
              Load Notifications
            </Button>
          </div>

          {notifications.isLoading && (
            <div className="mt-4 text-sm text-muted-foreground">
              Loading notifications...
            </div>
          )}

          {context.error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-600">{context.error}</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle>Notification Preferences</CardTitle>
          <CardDescription>
            Per-business notification settings (Business: {selectedBusinessId})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Notifications Enabled</label>
              <Button
                variant={preferences.preferences?.enabled ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleUpdatePreferences({ 
                  enabled: !preferences.preferences?.enabled 
                })}
                disabled={preferences.isUpdating}
              >
                {preferences.preferences?.enabled ? 'Enabled' : 'Disabled'}
              </Button>
            </div>

            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Booking Reminders</label>
              <Button
                variant={preferences.preferences?.bookingReminders ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleUpdatePreferences({ 
                  bookingReminders: !preferences.preferences?.bookingReminders 
                })}
                disabled={preferences.isUpdating}
              >
                {preferences.preferences?.bookingReminders ? 'On' : 'Off'}
              </Button>
            </div>

            <div className="flex items-center justify-between">
              <label className="text-sm font-medium">Show Badge Count</label>
              <Button
                variant={preferences.preferences?.showBadgeCount ? 'default' : 'outline'}
                size="sm"
                onClick={() => handleUpdatePreferences({ 
                  showBadgeCount: !preferences.preferences?.showBadgeCount 
                })}
                disabled={preferences.isUpdating}
              >
                {preferences.preferences?.showBadgeCount ? 'On' : 'Off'}
              </Button>
            </div>

            {preferences.isUpdating && (
              <div className="text-sm text-muted-foreground">
                Updating preferences...
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Current Week Notifications */}
      <Card>
        <CardHeader>
          <CardTitle>Current Week Notifications</CardTitle>
          <CardDescription>
            Showing notifications from {weekNotifications.weekRangeString}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {weekNotifications.isEmpty ? (
            <div className="text-center py-8 text-muted-foreground">
              <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No notifications this week</p>
              <p className="text-sm">Switch to a different business to see more notifications</p>
            </div>
          ) : (
            <div className="space-y-3">
              {weekNotifications.notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-3 border rounded-lg ${
                    notification.read ? 'bg-gray-50' : 'bg-blue-50 border-blue-200'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h4 className="font-medium text-sm">{notification.title}</h4>
                      <p className="text-sm text-muted-foreground mt-1">
                        {notification.message}
                      </p>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-xs">
                          {notification.type.replace('_', ' ')}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {new Date(notification.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1 ml-4">
                      {!notification.read && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => notifications.markAsRead(notification.id)}
                        >
                          <Check className="h-3 w-3" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => notifications.deleteNotification(notification.id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Debug Information */}
      <Card>
        <CardHeader>
          <CardTitle>Debug Information</CardTitle>
          <CardDescription>
            Internal state for development and testing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 text-sm font-mono">
            <div>Current Business ID: {context.currentBusinessId || 'null'}</div>
            <div>Selected Business ID: {selectedBusinessId}</div>
            <div>Total Badge Count: {badges.getTotalBadgeCount(businesses.map(b => b.id))}</div>
            <div>Is Loading: {notifications.isLoading ? 'true' : 'false'}</div>
            <div>Last Fetch: {context.lastFetch ? new Date(context.lastFetch).toLocaleString() : 'never'}</div>
            <div>Preferences Business ID: {preferences.businessId || 'null'}</div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}