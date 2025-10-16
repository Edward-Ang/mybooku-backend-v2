import { InAppNotification } from '@/types/notifications';

export interface BookingNotificationData {
  type: 'booking_reminder' | 'booking_cancellation' | 'booking_created' | 'booking_status_update';
  bookingId: string;
  businessId: string;
  customerName: string;
  startTime: string;
  endTime?: string;
  reason?: string;
  oldStatus?: string;
  newStatus?: string;
}

export interface PushSubscriptionData {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface NotificationPreferences {
  bookingReminders: boolean;
  bookingCancellations: boolean;
  reminderTiming: number; // minutes before appointment
}

export class BookingNotificationService {
  private static instance: BookingNotificationService;
  private baseUrl: string;
  private subscriptionId: string | null = null;

  private constructor() {
    this.baseUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  }

  static getInstance(): BookingNotificationService {
    if (!BookingNotificationService.instance) {
      BookingNotificationService.instance = new BookingNotificationService();
    }
    return BookingNotificationService.instance;
  }

  /**
   * Register push subscription with the backend
   */
  async registerPushSubscription(
    businessId: string,
    subscription: PushSubscriptionData,
    preferences: NotificationPreferences
  ): Promise<string> {
    try {
      const response = await fetch(`${this.baseUrl}/notifications/subscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          businessId,
          subscription,
          preferences,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to register push subscription');
      }

      this.subscriptionId = data.subscriptionId;
      localStorage.setItem('push-subscription-id', data.subscriptionId);
      
      return data.subscriptionId;
    } catch (error) {
      console.error('Failed to register push subscription:', error);
      throw error;
    }
  }

  /**
   * Update subscription preferences
   */
  async updateSubscriptionPreferences(
    subscriptionId: string,
    preferences: Partial<NotificationPreferences>
  ): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl}/notifications/subscription/${subscriptionId}/preferences`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          preferences,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to update subscription preferences');
      }
    } catch (error) {
      console.error('Failed to update subscription preferences:', error);
      throw error;
    }
  }

  /**
   * Remove push subscription
   */
  async removeSubscription(subscriptionId: string): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl}/notifications/subscription/${subscriptionId}`, {
        method: 'DELETE',
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to remove subscription');
      }

      this.subscriptionId = null;
      localStorage.removeItem('push-subscription-id');
    } catch (error) {
      console.error('Failed to remove subscription:', error);
      throw error;
    }
  }

  /**
   * Get business subscriptions
   */
  async getBusinessSubscriptions(businessId: string): Promise<any[]> {
    try {
      const response = await fetch(`${this.baseUrl}/notifications/business/${businessId}/subscriptions`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to get business subscriptions');
      }

      return data.subscriptions;
    } catch (error) {
      console.error('Failed to get business subscriptions:', error);
      throw error;
    }
  }

  /**
   * Send test notification
   */
  async sendTestNotification(
    businessId: string,
    type: BookingNotificationData['type'],
    bookingId?: string
  ): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl}/notifications/test`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          businessId,
          type,
          bookingId,
        }),
      });

      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || 'Failed to send test notification');
      }
    } catch (error) {
      console.error('Failed to send test notification:', error);
      throw error;
    }
  }

  /**
   * Convert booking notification data to InAppNotification format
   */
  convertToNotification(data: BookingNotificationData): Omit<InAppNotification, 'id' | 'timestamp'> {
    const baseNotification = {
      businessId: data.businessId,
      read: false,
      data: {
        bookingId: data.bookingId,
        customerName: data.customerName,
        startTime: data.startTime,
        endTime: data.endTime,
        reason: data.reason,
        oldStatus: data.oldStatus,
        newStatus: data.newStatus,
      },
    };

    switch (data.type) {
      case 'booking_reminder':
        return {
          ...baseNotification,
          type: 'booking_reminder',
          title: 'Booking Reminder',
          message: `Upcoming appointment with ${data.customerName}`,
        };

      case 'booking_cancellation':
        return {
          ...baseNotification,
          type: 'booking_cancellation',
          title: 'Booking Cancelled',
          message: `${data.customerName}'s appointment has been cancelled${data.reason ? `: ${data.reason}` : ''}`,
        };

      case 'booking_created':
        return {
          ...baseNotification,
          type: 'booking_reminder', // Map to existing type
          title: 'New Booking',
          message: `New appointment booked by ${data.customerName}`,
        };

      case 'booking_status_update':
        const statusMessages = {
          approved: 'approved',
          declined: 'declined',
          completed: 'completed',
          cancelled: 'cancelled',
          pending: 'pending',
        };
        
        return {
          ...baseNotification,
          type: 'booking_reminder', // Map to existing type
          title: 'Booking Status Updated',
          message: `${data.customerName}'s appointment has been ${statusMessages[data.newStatus as keyof typeof statusMessages] || data.newStatus}`,
        };

      default:
        throw new Error(`Unknown notification type: ${data.type}`);
    }
  }

  /**
   * Get stored subscription ID
   */
  getStoredSubscriptionId(): string | null {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem('push-subscription-id');
  }

  /**
   * Set subscription ID
   */
  setSubscriptionId(subscriptionId: string): void {
    this.subscriptionId = subscriptionId;
    if (typeof window !== 'undefined') {
      localStorage.setItem('push-subscription-id', subscriptionId);
    }
  }

  /**
   * Clear subscription ID
   */
  clearSubscriptionId(): void {
    this.subscriptionId = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('push-subscription-id');
    }
  }
}

export const bookingNotificationService = BookingNotificationService.getInstance();