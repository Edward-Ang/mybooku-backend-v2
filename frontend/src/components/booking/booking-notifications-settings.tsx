"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { useBookingNotifications } from '@/hooks/use-booking-notifications';
import { Bell, BellOff, TestTube, AlertCircle, CheckCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface BookingNotificationsSettingsProps {
  businessId: string;
  className?: string;
}

export function BookingNotificationsSettings({ 
  businessId, 
  className 
}: BookingNotificationsSettingsProps) {
  const {
    isRegistered,
    subscriptionId,
    isLoading,
    error,
    registerForNotifications,
    updatePreferences,
    unregisterNotifications,
    sendTestNotification,
    clearError,
  } = useBookingNotifications();

  const [preferences, setPreferences] = useState({
    bookingReminders: true,
    bookingCancellations: true,
    reminderTiming: 60, // 1 hour in minutes
  });

  const [hasChanges, setHasChanges] = useState(false);

  /**
   * Handle preference changes
   */
  const handlePreferenceChange = (key: keyof typeof preferences, value: boolean | number) => {
    setPreferences(prev => ({
      ...prev,
      [key]: value,
    }));
    setHasChanges(true);
  };

  /**
   * Save preferences
   */
  const handleSavePreferences = async () => {
    try {
      if (isRegistered) {
        await updatePreferences(preferences);
      } else {
        await registerForNotifications(businessId, preferences);
      }
      setHasChanges(false);
    } catch (error) {
      console.error('Failed to save preferences:', error);
    }
  };

  /**
   * Handle registration toggle
   */
  const handleRegistrationToggle = async () => {
    try {
      if (isRegistered) {
        await unregisterNotifications();
      } else {
        await registerForNotifications(businessId, preferences);
        setHasChanges(false);
      }
    } catch (error) {
      console.error('Failed to toggle registration:', error);
    }
  };

  /**
   * Send test notification
   */
  const handleTestNotification = async (type: 'booking_reminder' | 'booking_cancellation' | 'booking_created') => {
    try {
      await sendTestNotification(businessId, type);
    } catch (error) {
      console.error('Failed to send test notification:', error);
    }
  };

  /**
   * Get reminder timing options
   */
  const reminderTimingOptions = [
    { value: 15, label: '15 minutes' },
    { value: 30, label: '30 minutes' },
    { value: 60, label: '1 hour' },
    { value: 120, label: '2 hours' },
    { value: 240, label: '4 hours' },
    { value: 480, label: '8 hours' },
    { value: 1440, label: '24 hours' },
  ];

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {isRegistered ? (
            <Bell className="h-5 w-5 text-green-600" />
          ) : (
            <BellOff className="h-5 w-5 text-gray-400" />
          )}
          Booking Notifications
          {isRegistered && (
            <Badge variant="secondary" className="ml-auto">
              Active
            </Badge>
          )}
        </CardTitle>
        <CardDescription>
          Get push notifications for booking reminders and cancellations
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Error Alert */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              {error}
              <Button
                variant="ghost"
                size="sm"
                onClick={clearError}
                className="h-auto p-1"
              >
                Dismiss
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {/* Registration Status */}
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <Label className="text-base font-medium">
              Push Notifications
            </Label>
            <p className="text-sm text-muted-foreground">
              {isRegistered 
                ? 'You will receive push notifications for booking events'
                : 'Enable push notifications to get real-time booking updates'
              }
            </p>
          </div>
          <Button
            onClick={handleRegistrationToggle}
            disabled={isLoading}
            variant={isRegistered ? "destructive" : "default"}
            className="min-w-[100px]"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isRegistered ? (
              'Disable'
            ) : (
              'Enable'
            )}
          </Button>
        </div>

        {/* Notification Preferences */}
        {(isRegistered || hasChanges) && (
          <div className="space-y-4 border-t pt-4">
            <h4 className="font-medium">Notification Preferences</h4>
            
            {/* Booking Reminders */}
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="booking-reminders">Booking Reminders</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified before upcoming appointments
                </p>
              </div>
              <Switch
                id="booking-reminders"
                checked={preferences.bookingReminders}
                onCheckedChange={(checked) => 
                  handlePreferenceChange('bookingReminders', checked)
                }
                disabled={isLoading}
              />
            </div>

            {/* Reminder Timing */}
            {preferences.bookingReminders && (
              <div className="ml-4 space-y-2">
                <Label htmlFor="reminder-timing">Reminder Timing</Label>
                <Select
                  value={preferences.reminderTiming.toString()}
                  onValueChange={(value) => 
                    handlePreferenceChange('reminderTiming', parseInt(value))
                  }
                  disabled={isLoading}
                >
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {reminderTimingOptions.map((option) => (
                      <SelectItem key={option.value} value={option.value.toString()}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  How long before the appointment to send reminders
                </p>
              </div>
            )}

            {/* Booking Cancellations */}
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label htmlFor="booking-cancellations">Booking Cancellations</Label>
                <p className="text-sm text-muted-foreground">
                  Get notified when bookings are cancelled
                </p>
              </div>
              <Switch
                id="booking-cancellations"
                checked={preferences.bookingCancellations}
                onCheckedChange={(checked) => 
                  handlePreferenceChange('bookingCancellations', checked)
                }
                disabled={isLoading}
              />
            </div>

            {/* Save Changes Button */}
            {hasChanges && (
              <div className="flex justify-end pt-2">
                <Button
                  onClick={handleSavePreferences}
                  disabled={isLoading}
                  className="min-w-[120px]"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Test Notifications */}
        {isRegistered && (
          <div className="space-y-4 border-t pt-4">
            <h4 className="font-medium flex items-center gap-2">
              <TestTube className="h-4 w-4" />
              Test Notifications
            </h4>
            <p className="text-sm text-muted-foreground">
              Send test notifications to verify your setup is working
            </p>
            
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTestNotification('booking_reminder')}
                disabled={isLoading}
              >
                Test Reminder
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTestNotification('booking_cancellation')}
                disabled={isLoading}
              >
                Test Cancellation
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleTestNotification('booking_created')}
                disabled={isLoading}
              >
                Test New Booking
              </Button>
            </div>
          </div>
        )}

        {/* Subscription Info */}
        {subscriptionId && (
          <div className="text-xs text-muted-foreground border-t pt-4">
            <p>Subscription ID: {subscriptionId}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}