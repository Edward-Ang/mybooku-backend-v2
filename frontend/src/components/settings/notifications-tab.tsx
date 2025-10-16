"use client";

import { useState, useEffect } from "react";
import { Bell, AlertCircle, CheckCircle2, Loader2, Clock } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { BusinessNotificationPreferences, DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES } from "@/types/notifications";
import { inAppNotificationService } from "@/lib/in-app-notification-service";
import { NotificationErrorBoundary } from "@/components/notification/notification-error-boundary";
import { NotificationErrorDisplay } from "@/components/notification/notification-error-display";
import { NotificationPreferencesLoading } from "@/components/notification/notification-loading-states";
import { useNotificationPreferencesErrorHandling } from "@/hooks/use-notification-error-handling";

interface NotificationsTabProps {
  businessId?: string;
}

// Reminder timing options in minutes
const REMINDER_TIMING_OPTIONS = [
  { value: 15, label: '15 minutes before' },
  { value: 30, label: '30 minutes before' },
  { value: 60, label: '1 hour before' },
  { value: 120, label: '2 hours before' },
  { value: 240, label: '4 hours before' },
  { value: 1440, label: '1 day before' },
];

export function NotificationsTab({
  businessId
}: NotificationsTabProps) {
  const [currentPreferences, setCurrentPreferences] = useState<BusinessNotificationPreferences>(DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES);
  const [updatingItems, setUpdatingItems] = useState<Set<string>>(new Set());
  const [lastSaveStatus, setLastSaveStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [isLoading, setIsLoading] = useState(false);
  const errorHandling = useNotificationPreferencesErrorHandling();

  // Load preferences on mount
  useEffect(() => {
    if (businessId) {
      loadPreferences();
    }
  }, [businessId]);

  const loadPreferences = async () => {
    if (!businessId) return;

    setIsLoading(true);
    const result = await errorHandling.executeWithRetry(async () => {
      const loadedPreferences = await inAppNotificationService.getPreferences(businessId);
      const safePreferences = {
        ...DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES,
        ...loadedPreferences,
        // Ensure reminderTiming is always a number
        reminderTiming: loadedPreferences.reminderTiming ?? DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES.reminderTiming,
      };
      setCurrentPreferences(safePreferences);
      return safePreferences;
    });
    setIsLoading(false);

    return result;
  };

  const handlePreferenceChange = async (key: keyof BusinessNotificationPreferences, value: boolean | number) => {
    if (!businessId) {
      errorHandling.handleError(new Error('Business ID is required'));
      return;
    }

    const itemKey = String(key);
    setUpdatingItems(prev => new Set(prev).add(itemKey));
    setLastSaveStatus('saving');

    const result = await errorHandling.executeWithRetry(async () => {
      const updatedPreferences = {
        ...currentPreferences,
        [key]: value,
      };

      // Update backend
      await inAppNotificationService.updatePreferences(businessId, updatedPreferences);

      // Update local state
      setCurrentPreferences(updatedPreferences);

      return updatedPreferences;
    });

    if (result) {
      setLastSaveStatus('success');
      toast.success('Notification preference updated');

      // Clear success status after a delay
      setTimeout(() => {
        setLastSaveStatus('idle');
      }, 2000);
    } else {
      setLastSaveStatus('error');

      // Clear error status after a delay
      setTimeout(() => {
        setLastSaveStatus('idle');
      }, 3000);
    }

    setUpdatingItems(prev => {
      const newSet = new Set(prev);
      newSet.delete(String(key));
      return newSet;
    });
  };

  const handleReminderTimingChange = async (value: string) => {
    const timing = parseInt(value, 10);
    // Ensure timing is a valid number
    if (!isNaN(timing) && timing > 0) {
      await handlePreferenceChange('reminderTiming', timing);
    }
  };

  const isItemUpdating = (key: keyof BusinessNotificationPreferences): boolean => {
    return updatingItems.has(String(key));
  };

  return (
    <NotificationErrorBoundary context="Notification Preferences" enableRecovery>
      <div
        className="space-y-6"
        role="region"
        aria-labelledby="notification-settings-heading"
        aria-describedby="notification-settings-description"
      >
        {/* Error Display */}
        {errorHandling.hasError && (
          <NotificationErrorDisplay
            error={errorHandling.error}
            onRetry={errorHandling.retry}
            onDismiss={errorHandling.clearError}
            context="Loading preferences"
          />
        )}

        {/* Header */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2
              id="notification-settings-heading"
              className="text-lg font-semibold text-foreground transition-colors"
            >
              In-App Notification Settings
            </h2>
            {lastSaveStatus === 'saving' && (
              <Loader2
                className="h-4 w-4 animate-spin text-muted-foreground"
                aria-label="Saving preferences"
              />
            )}
            {lastSaveStatus === 'success' && (
              <CheckCircle2
                className="h-4 w-4 text-green-500 animate-in zoom-in-50 duration-200"
                aria-label="Preferences saved successfully"
              />
            )}
            {lastSaveStatus === 'error' && (
              <AlertCircle
                className="h-4 w-4 text-destructive animate-in zoom-in-50 duration-200"
                aria-label="Error saving preferences"
              />
            )}
          </div>
          <p
            id="notification-settings-description"
            className="text-sm text-muted-foreground transition-colors"
          >
            Manage your in-app notification preferences for this business
          </p>
          {lastSaveStatus === 'saving' && (
            <p className="text-xs text-muted-foreground animate-in slide-in-from-top-1 duration-200">
              Saving preferences...
            </p>
          )}
          {lastSaveStatus === 'success' && (
            <p className="text-xs text-green-600 dark:text-green-400 animate-in slide-in-from-top-1 duration-200">
              Preferences saved successfully
            </p>
          )}
          {lastSaveStatus === 'error' && (
            <p className="text-xs text-destructive animate-in slide-in-from-top-1 duration-200">
              Failed to save preferences. Please try again.
            </p>
          )}
        </div>

        {isLoading ? (
          <NotificationPreferencesLoading />
        ) : (
          <Card className="bg-card text-card-foreground transition-colors">
            <CardContent className="px-6 space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-sm font-medium text-foreground flex items-center gap-2 transition-colors">
                    <Bell className="h-4 w-4 text-muted-foreground transition-colors" />
                    In-App Notifications
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Choose which in-app notifications you want to receive for this business
                  </p>
                </div>

                {/* Master Enable/Disable */}
                <div className="flex items-center justify-between py-3 min-h-[44px]">
                  <div className="space-y-1 flex-1">
                    <Label
                      htmlFor="notifications-enabled"
                      className="text-sm font-medium cursor-pointer"
                    >
                      Enable Notifications
                    </Label>
                    <p
                      className="text-sm text-muted-foreground leading-relaxed"
                      id="notifications-enabled-description"
                    >
                      Turn on/off all in-app notifications for this business
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    {isItemUpdating('enabled') && (
                      <Loader2
                        className="h-4 w-4 animate-spin text-muted-foreground"
                        data-testid="loading-spinner"
                        aria-label="Updating notification setting"
                      />
                    )}
                    <Switch
                      id="notifications-enabled"
                      checked={currentPreferences.enabled}
                      onCheckedChange={(checked: boolean) =>
                        handlePreferenceChange('enabled', checked)
                      }
                      disabled={isItemUpdating('enabled')}
                      className="data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground"
                      aria-describedby="notifications-enabled-description"
                      aria-label={`${currentPreferences.enabled ? 'Disable' : 'Enable'} all notifications`}
                    />
                  </div>
                </div>

                <Separator />

                {/* Notification Types */}
                <fieldset
                  className="space-y-4 transition-opacity"
                  style={{ opacity: currentPreferences.enabled ? 1 : 0.5 }}
                  aria-labelledby="notification-types-legend"
                  disabled={!currentPreferences.enabled}
                >
                  <legend id="notification-types-legend" className="sr-only">
                    Notification type preferences
                  </legend>

                  {/* Booking Reminders */}
                  <div className="flex items-center justify-between py-3 min-h-[44px]">
                    <div className="space-y-1 flex-1">
                      <Label
                        htmlFor="booking-reminders"
                        className="text-sm font-medium cursor-pointer"
                      >
                        Booking Reminders
                      </Label>
                      <p
                        className="text-sm text-muted-foreground leading-relaxed"
                        id="booking-reminders-description"
                      >
                        Get notified before upcoming appointments
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isItemUpdating('bookingReminders') && (
                        <Loader2
                          className="h-4 w-4 animate-spin text-muted-foreground"
                          data-testid="loading-spinner"
                          aria-label="Updating booking reminders setting"
                        />
                      )}
                      <Switch
                        id="booking-reminders"
                        checked={currentPreferences.bookingReminders}
                        onCheckedChange={(checked: boolean) =>
                          handlePreferenceChange('bookingReminders', checked)
                        }
                        disabled={!currentPreferences.enabled || isItemUpdating('bookingReminders')}
                        className="data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground"
                        aria-describedby="booking-reminders-description"
                        aria-label={`${currentPreferences.bookingReminders ? 'Disable' : 'Enable'} booking reminder notifications`}
                      />
                    </div>
                  </div>

                  <Separator />

                  {/* Reminder Timing */}
                  <div className="flex items-center justify-between py-3 min-h-[44px]">
                    <div className="space-y-1 flex-1">
                      <Label
                        htmlFor="reminder-timing"
                        className="text-sm font-medium cursor-pointer flex items-center gap-2"
                      >
                        <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        Reminder Timing
                      </Label>
                      <p
                        className="text-sm text-muted-foreground leading-relaxed"
                        id="reminder-timing-description"
                      >
                        How far in advance to send booking reminders
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isItemUpdating('reminderTiming') && (
                        <Loader2
                          className="h-4 w-4 animate-spin text-muted-foreground"
                          data-testid="loading-spinner"
                          aria-label="Updating reminder timing setting"
                        />
                      )}
                      <Select
                        value={currentPreferences.reminderTiming?.toString() || '60'}
                        onValueChange={handleReminderTimingChange}
                        disabled={!currentPreferences.enabled || !currentPreferences.bookingReminders || isItemUpdating('reminderTiming')}
                      >
                        <SelectTrigger
                          className="w-48 min-h-[44px] sm:min-h-[40px]"
                          aria-describedby="reminder-timing-description"
                          aria-label="Select reminder timing"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {REMINDER_TIMING_OPTIONS.map((option) => (
                            <SelectItem
                              key={option.value}
                              value={option.value.toString()}
                              className="min-h-[44px] sm:min-h-[36px]"
                            >
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Separator />

                  {/* New Bookings */}
                  <div className="flex items-center justify-between py-3 min-h-[44px]">
                    <div className="space-y-1 flex-1">
                      <Label
                        htmlFor="booking-created"
                        className="text-sm font-medium cursor-pointer"
                      >
                        New Bookings
                      </Label>
                      <p
                        className="text-sm text-muted-foreground leading-relaxed"
                        id="booking-created-description"
                      >
                        Get notified when new bookings are created
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isItemUpdating('bookingCreated') && (
                        <Loader2
                          className="h-4 w-4 animate-spin text-muted-foreground"
                          data-testid="loading-spinner"
                          aria-label="Updating new bookings setting"
                        />
                      )}
                      <Switch
                        id="booking-created"
                        checked={currentPreferences.bookingCreated}
                        onCheckedChange={(checked: boolean) =>
                          handlePreferenceChange('bookingCreated', checked)
                        }
                        disabled={!currentPreferences.enabled || isItemUpdating('bookingCreated')}
                        className="data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground"
                        aria-describedby="booking-created-description"
                        aria-label={`${currentPreferences.bookingCreated ? 'Disable' : 'Enable'} new booking notifications`}
                      />
                    </div>
                  </div>

                  <Separator />

                  {/* Booking Cancellations */}
                  <div className="flex items-center justify-between py-3 min-h-[44px]">
                    <div className="space-y-1 flex-1">
                      <Label
                        htmlFor="booking-cancellations"
                        className="text-sm font-medium cursor-pointer"
                      >
                        Booking Cancellations
                      </Label>
                      <p
                        className="text-sm text-muted-foreground leading-relaxed"
                        id="booking-cancellations-description"
                      >
                        Get notified when bookings are cancelled
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {isItemUpdating('bookingCancellations') && (
                        <Loader2
                          className="h-4 w-4 animate-spin text-muted-foreground"
                          data-testid="loading-spinner"
                          aria-label="Updating booking cancellations setting"
                        />
                      )}
                      <Switch
                        id="booking-cancellations"
                        checked={currentPreferences.bookingCancellations}
                        onCheckedChange={(checked: boolean) =>
                          handlePreferenceChange('bookingCancellations', checked)
                        }
                        disabled={!currentPreferences.enabled || isItemUpdating('bookingCancellations')}
                        className="data-[state=checked]:bg-accent data-[state=checked]:text-accent-foreground"
                        aria-describedby="booking-cancellations-description"
                        aria-label={`${currentPreferences.bookingCancellations ? 'Disable' : 'Enable'} booking cancellation notifications`}
                      />
                    </div>
                  </div>
                </fieldset>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </NotificationErrorBoundary>
  );
}