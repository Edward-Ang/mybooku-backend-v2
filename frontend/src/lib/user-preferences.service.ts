import { NotificationPreferences } from '@/types/notifications';

export interface UserPreferences {
  email: {
    bookingConfirmations: boolean;
    bookingReminders: boolean;
    cancellations: boolean;
    systemUpdates: boolean;
  };
  push: {
    bookingReminders: boolean;
    bookingCancellations: boolean;
    reminderTiming: number;
    enabled: boolean;
  };
  sms: {
    bookingReminders: boolean;
    emergencyAlerts: boolean;
  };
}

class UserPreferencesService {
  private baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8888';

  /**
   * Get user preferences
   */
  async getPreferences(userId: string): Promise<UserPreferences> {
    try {
      const response = await fetch(`${this.baseUrl}/users/${userId}/preferences`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch preferences: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Validate the structure to ensure it's correct
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid preferences data received from server');
      }
      
      // Ensure email, push, and sms are objects, not strings or other types
      if (typeof data.email !== 'object' || typeof data.push !== 'object' || typeof data.sms !== 'object') {
        throw new Error('Invalid preferences structure received from server');
      }
      
      return data;
    } catch (error) {
      console.error('Failed to get user preferences:', error);
      throw error;
    }
  }

  /**
   * Update user preferences
   */
  async updatePreferences(userId: string, preferences: Partial<UserPreferences>): Promise<UserPreferences> {
    try {
      const response = await fetch(`${this.baseUrl}/users/${userId}/preferences`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(preferences),
      });

      if (!response.ok) {
        throw new Error(`Failed to update preferences: ${response.statusText}`);
      }

      const data = await response.json();
      
      // Validate the structure to ensure it's correct
      if (!data || typeof data !== 'object') {
        throw new Error('Invalid preferences data received from server');
      }
      
      // Ensure email, push, and sms are objects, not strings or other types
      if (typeof data.email !== 'object' || typeof data.push !== 'object' || typeof data.sms !== 'object') {
        throw new Error('Invalid preferences structure received from server');
      }
      
      return data;
    } catch (error) {
      console.error('Failed to update user preferences:', error);
      throw error;
    }
  }

  /**
   * Convert NotificationPreferences to UserPreferences format
   */
  convertToUserPreferences(notificationPreferences: NotificationPreferences): UserPreferences {
    return {
      email: {
        bookingConfirmations: notificationPreferences.email?.bookingConfirmations ?? true,
        bookingReminders: notificationPreferences.email?.bookingReminders ?? true,
        cancellations: notificationPreferences.email?.cancellations ?? true,
        systemUpdates: notificationPreferences.email?.systemUpdates ?? false,
      },
      push: {
        bookingReminders: notificationPreferences.push?.bookingReminders ?? true,
        bookingCancellations: notificationPreferences.push?.bookingCancellations ?? true,
        reminderTiming: notificationPreferences.push?.reminderTiming ?? 60,
        enabled: notificationPreferences.push?.enabled ?? false,
      },
      sms: {
        bookingReminders: notificationPreferences.sms?.bookingReminders ?? false,
        emergencyAlerts: notificationPreferences.sms?.emergencyAlerts ?? true,
      },
    };
  }

  /**
   * Convert UserPreferences to NotificationPreferences format
   */
  convertToNotificationPreferences(userPreferences: UserPreferences): NotificationPreferences {
    return {
      email: userPreferences.email,
      push: userPreferences.push,
      sms: userPreferences.sms,
    };
  }
}

export const userPreferencesService = new UserPreferencesService();