import { useState, useEffect, useCallback } from 'react';
import { getCurrentUser } from '@/lib/auth';
import { userPreferencesService, UserPreferences } from '@/lib/user-preferences.service';
import { NotificationPreferences } from '@/types/notifications';
import { toast } from 'sonner';

export function useUserPreferences() {
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const user = getCurrentUser();

  /**
   * Load user preferences from the backend
   */
  const loadPreferences = useCallback(async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const userPrefs = await userPreferencesService.getPreferences(user.id);
      setPreferences(userPrefs);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load preferences';
      setError(errorMessage);
      console.error('Failed to load user preferences:', err);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  /**
   * Update user preferences
   */
  const updatePreferences = useCallback(async (newPreferences: Partial<UserPreferences>) => {
    if (!user?.id) {
      throw new Error('User not authenticated');
    }

    try {
      const updatedPrefs = await userPreferencesService.updatePreferences(user.id, newPreferences);
      setPreferences(updatedPrefs);
      return updatedPrefs;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to update preferences';
      setError(errorMessage);
      throw err;
    }
  }, [user?.id]);

  /**
   * Update preferences from NotificationPreferences format
   */
  const updateFromNotificationPreferences = useCallback(async (notificationPrefs: NotificationPreferences) => {
    const userPrefs = userPreferencesService.convertToUserPreferences(notificationPrefs);
    return updatePreferences(userPrefs);
  }, [updatePreferences]);

  /**
   * Get preferences in NotificationPreferences format
   */
  const getNotificationPreferences = useCallback((): NotificationPreferences | null => {
    if (!preferences) return null;
    return userPreferencesService.convertToNotificationPreferences(preferences);
  }, [preferences]);

  // Load preferences on mount
  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  return {
    preferences,
    loading,
    error,
    updatePreferences,
    updateFromNotificationPreferences,
    getNotificationPreferences,
    reload: loadPreferences,
    isAuthenticated: !!user?.id,
  };
}