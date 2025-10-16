/**
 * In-App Notification Service
 * Handles API calls for in-app notifications with per-business support
 */

import { InAppNotification, BusinessNotificationPreferences } from '@/types/notifications';
import { ApiError, NetworkError } from '@/lib/api';
import { NotificationErrorHandler, createSafeOperation } from '@/lib/notification-error-handler';

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

interface NotificationResponse {
  notifications: InAppNotification[];
  unreadCount: number;
  totalCount: number;
  hasMore: boolean;
}

interface UnreadCountResponse {
  count: number;
}

interface PreferencesResponse {
  preferences: BusinessNotificationPreferences;
}

interface CreateNotificationRequest {
  businessId: string;
  userId?: string;
  type: 'booking_reminder' | 'booking_cancellation' | 'booking_created' | 'booking_updated' | 'emergency_alert' | 'payment_failure';
  title: string;
  message: string;
  data?: Record<string, any>;
  bookingId?: string;
  customerId?: string;
}

class InAppNotificationService {
  private getAuthHeaders(): Record<string, string> {
    const token = typeof window !== 'undefined' ? localStorage.getItem("access_token") : null;
    return {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    };
  }

  private async apiCall<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const config: RequestInit = {
      ...options,
      headers: {
        ...this.getAuthHeaders(),
        ...options.headers,
      },
    };

    try {
      const response = await fetch(`${API_URL}${endpoint}`, config);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new ApiError(
          errorData?.message || `HTTP error! status: ${response.status}`,
          response.status,
          errorData
        );
      }

      return response.json();
    } catch (error) {
      if (error instanceof TypeError && error.message.includes('fetch')) {
        throw new NetworkError('Network connection failed. Please check your internet connection.');
      }
      throw error;
    }
  }

  /**
   * Get notifications for a specific business (current week only)
   */
  async getNotifications(businessId: string): Promise<NotificationResponse> {
    const params = new URLSearchParams({
      businessId,
      currentWeekOnly: 'true',
    });

    const response = await this.apiCall<any>(`/api/notifications?${params}`);
    
    // Transform backend response to frontend format
    const transformedNotifications = response.notifications?.map((notification: any) => ({
      ...notification,
      timestamp: new Date(notification.createdAt).getTime(),
      readAt: notification.readAt ? new Date(notification.readAt).getTime() : undefined,
    })) || [];

    return {
      notifications: transformedNotifications,
      unreadCount: response.unreadCount || 0,
      totalCount: response.totalCount || 0,
      hasMore: response.hasMore || false,
    };
  }

  /**
   * Safe version of getNotifications with error handling
   */
  getNotificationsSafe = createSafeOperation(
    this.getNotifications.bind(this),
    'get notifications',
    { maxRetries: 3, baseDelay: 1000 }
  );

  /**
   * Get unread notification count for a business
   */
  async getUnreadCount(businessId: string): Promise<number> {
    const params = new URLSearchParams({ businessId });
    const response = await this.apiCall<UnreadCountResponse>(`/api/notifications/unread-count?${params}`);
    return response.count;
  }

  /**
   * Mark a notification as read
   */
  async markAsRead(notificationId: string): Promise<void> {
    await this.apiCall(`/api/notifications/${notificationId}/read`, {
      method: 'PATCH',
      body: JSON.stringify({ read: true }),
    });
  }

  /**
   * Safe version of markAsRead with error handling
   */
  markAsReadSafe = createSafeOperation(
    this.markAsRead.bind(this),
    'mark notification as read',
    { maxRetries: 2, baseDelay: 500 }
  );

  /**
   * Mark all notifications as read for a business
   */
  async markAllAsRead(businessId: string): Promise<void> {
    await this.apiCall('/api/notifications/mark-all-read', {
      method: 'PATCH',
      body: JSON.stringify({ businessId }),
    });
  }

  /**
   * Delete a notification
   */
  async deleteNotification(notificationId: string): Promise<void> {
    await this.apiCall(`/api/notifications/${notificationId}`, {
      method: 'DELETE',
    });
  }

  /**
   * Create a new notification
   */
  async createNotification(request: CreateNotificationRequest): Promise<InAppNotification> {
    return this.apiCall<InAppNotification>('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  /**
   * Get notification preferences for a business
   */
  async getPreferences(businessId: string): Promise<BusinessNotificationPreferences> {
    const params = new URLSearchParams({ businessId });
    const response = await this.apiCall<PreferencesResponse>(`/api/notifications/preferences?${params}`);
    return response.preferences;
  }

  /**
   * Update notification preferences for a business
   */
  async updatePreferences(businessId: string, preferences: BusinessNotificationPreferences): Promise<void> {
    await this.apiCall('/api/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify({ businessId, preferences }),
    });
  }

  /**
   * Safe version of updatePreferences with error handling
   */
  updatePreferencesSafe = createSafeOperation(
    this.updatePreferences.bind(this),
    'update notification preferences',
    { maxRetries: 3, baseDelay: 1000 }
  );

  /**
   * Subscribe to real-time notification updates (WebSocket or Server-Sent Events)
   * For now, this is a placeholder that returns a cleanup function
   */
  subscribeToUpdates(businessId: string, onUpdate: (notification: InAppNotification) => void): () => void {
    // TODO: Implement WebSocket or Server-Sent Events subscription
    console.log(`Subscribing to updates for business: ${businessId}`);
    
    // Return cleanup function
    return () => {
      console.log(`Unsubscribing from updates for business: ${businessId}`);
    };
  }
}

export const inAppNotificationService = new InAppNotificationService();