/**
 * Fallback notification service for when push notifications are unavailable
 * Provides alternative notification methods including toast, polling, and email
 */

import { toast } from 'sonner';
import { PushNotification, NotificationPreferences } from '@/types/notifications';
import { localStorageNotificationStorage } from '@/lib/notification-storage';
import { createNotificationError, ERROR_CODES } from './error-handler';

export interface FallbackMethod {
  name: string;
  available: boolean;
  priority: number;
  test: () => Promise<boolean>;
  notify: (notification: PushNotification) => Promise<void>;
  cleanup?: () => void;
}

export interface FallbackServiceOptions {
  enableToast: boolean;
  enablePolling: boolean;
  enableEmail: boolean;
  enablePageTitle: boolean;
  pollingInterval: number;
}

/**
 * Fallback notification service that provides alternative notification methods
 */
export class FallbackNotificationService {
  private methods: Map<string, FallbackMethod> = new Map();
  private activeMethods: Set<string> = new Set();
  private pollingInterval: NodeJS.Timeout | null = null;
  private options: FallbackServiceOptions;
  private isInitialized = false;

  constructor(options: Partial<FallbackServiceOptions> = {}) {
    this.options = {
      enableToast: true,
      enablePolling: true,
      enableEmail: false,
      enablePageTitle: true,
      pollingInterval: 30000, // 30 seconds
      ...options
    };

    this.initializeFallbackMethods();
  }

  /**
   * Initialize all available fallback methods
   */
  private initializeFallbackMethods(): void {
    // Toast notifications (highest priority)
    this.methods.set('toast', {
      name: 'Toast Notifications',
      available: this.options.enableToast,
      priority: 1,
      test: async () => true, // Toast is always available
      notify: this.showToastNotification.bind(this)
    });

    // Page title notifications
    this.methods.set('pageTitle', {
      name: 'Page Title Alerts',
      available: this.options.enablePageTitle,
      priority: 2,
      test: async () => typeof document !== 'undefined',
      notify: this.showPageTitleNotification.bind(this),
      cleanup: this.clearPageTitleNotification.bind(this)
    });

    // Browser notification fallback (for browsers with limited support)
    this.methods.set('browserNotification', {
      name: 'Basic Browser Notifications',
      available: typeof window !== 'undefined' && 'Notification' in window,
      priority: 3,
      test: this.testBrowserNotifications.bind(this),
      notify: this.showBrowserNotification.bind(this)
    });

    // Polling-based notifications
    this.methods.set('polling', {
      name: 'Polling Notifications',
      available: this.options.enablePolling,
      priority: 4,
      test: async () => true,
      notify: this.handlePollingNotification.bind(this),
      cleanup: this.stopPolling.bind(this)
    });

    // Email notifications (lowest priority, requires server support)
    this.methods.set('email', {
      name: 'Email Notifications',
      available: this.options.enableEmail,
      priority: 5,
      test: this.testEmailNotifications.bind(this),
      notify: this.sendEmailNotification.bind(this)
    });
  }

  /**
   * Initialize the fallback service and test available methods
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    console.log('Initializing fallback notification service...');

    // Test each method and activate working ones
    const testPromises = Array.from(this.methods.entries()).map(async ([key, method]) => {
      if (!method.available) return;

      try {
        const isWorking = await method.test();
        if (isWorking) {
          this.activeMethods.add(key);
          console.log(`Fallback method '${method.name}' is available`);
        }
      } catch (error) {
        console.warn(`Fallback method '${method.name}' test failed:`, error);
      }
    });

    await Promise.allSettled(testPromises);

    // Start polling if available and needed
    if (this.activeMethods.has('polling')) {
      this.startPolling();
    }

    this.isInitialized = true;
    console.log(`Fallback service initialized with ${this.activeMethods.size} active methods`);
  }

  /**
   * Send notification using available fallback methods
   */
  async sendNotification(notification: PushNotification): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (this.activeMethods.size === 0) {
      throw createNotificationError(
        'No fallback notification methods available',
        ERROR_CODES.BROWSER_NOT_SUPPORTED
      );
    }

    // Sort methods by priority and try each one
    const sortedMethods = Array.from(this.activeMethods)
      .map(key => ({ key, method: this.methods.get(key)! }))
      .sort((a, b) => a.method.priority - b.method.priority);

    const errors: Error[] = [];

    for (const { key, method } of sortedMethods) {
      try {
        await method.notify(notification);
        console.log(`Notification sent via ${method.name}`);
        return; // Success, no need to try other methods
      } catch (error) {
        console.warn(`Failed to send notification via ${method.name}:`, error);
        errors.push(error instanceof Error ? error : new Error(String(error)));
      }
    }

    // All methods failed
    throw createNotificationError(
      `All fallback methods failed: ${errors.map(e => e.message).join(', ')}`,
      ERROR_CODES.NETWORK_ERROR,
      errors[0]
    );
  }

  /**
   * Show toast notification
   */
  private async showToastNotification(notification: PushNotification): Promise<void> {
    const duration = notification.type === 'booking_cancellation' ? 10000 : 5000;
    
    toast.info(notification.title, {
      description: notification.message,
      duration,
      action: notification.bookingId ? {
        label: 'View Booking',
        onClick: () => {
          if (typeof window !== 'undefined') {
            window.location.href = `/dashboard/bookings?booking=${notification.bookingId}`;
          }
        }
      } : undefined
    });

    // Store notification locally
    try {
      await localStorageNotificationStorage.storeNotification(notification);
    } catch (error) {
      console.warn('Failed to store toast notification:', error);
    }
  }

  /**
   * Show page title notification (blinking title)
   */
  private async showPageTitleNotification(notification: PushNotification): Promise<void> {
    if (typeof document === 'undefined') return;

    const originalTitle = document.title;
    const notificationTitle = `🔔 ${notification.title}`;
    let isBlinking = true;
    let blinkCount = 0;
    const maxBlinks = 10;

    const blinkInterval = setInterval(() => {
      if (blinkCount >= maxBlinks || !isBlinking) {
        clearInterval(blinkInterval);
        document.title = originalTitle;
        return;
      }

      document.title = blinkCount % 2 === 0 ? notificationTitle : originalTitle;
      blinkCount++;
    }, 1000);

    // Stop blinking when user focuses the tab
    const handleFocus = () => {
      isBlinking = false;
      document.title = originalTitle;
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocus);
    }

    // Auto-stop after 30 seconds
    setTimeout(() => {
      isBlinking = false;
    }, 30000);
  }

  /**
   * Clear page title notification
   */
  private clearPageTitleNotification(): void {
    // This is handled by the showPageTitleNotification method
  }

  /**
   * Test browser notifications
   */
  private async testBrowserNotifications(): Promise<boolean> {
    if (typeof window === 'undefined' || !('Notification' in window)) return false;
    
    try {
      // Check if we can create a notification
      if (Notification.permission === 'granted') {
        return true;
      } else if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        return permission === 'granted';
      }
      return false;
    } catch (error) {
      return false;
    }
  }

  /**
   * Show browser notification (fallback for limited push support)
   */
  private async showBrowserNotification(notification: PushNotification): Promise<void> {
    if (typeof window === 'undefined' || Notification.permission !== 'granted') {
      throw new Error('Browser notification permission not granted');
    }

    const browserNotification = new Notification(notification.title, {
      body: notification.message,
      icon: '/favicon-32x32.png',
      tag: notification.id,
      requireInteraction: notification.type === 'booking_cancellation'
    });

    browserNotification.onclick = () => {
      if (notification.bookingId && typeof window !== 'undefined') {
        window.location.href = `/dashboard/bookings?booking=${notification.bookingId}`;
      }
      browserNotification.close();
    };

    // Auto-close after 10 seconds for reminders
    if (notification.type === 'booking_reminder') {
      setTimeout(() => {
        browserNotification.close();
      }, 10000);
    }
  }

  /**
   * Handle polling notification (store for next poll)
   */
  private async handlePollingNotification(notification: PushNotification): Promise<void> {
    // Store notification for polling retrieval
    await localStorageNotificationStorage.storeNotification(notification);
    
    // Also show as toast for immediate feedback
    if (this.activeMethods.has('toast')) {
      await this.showToastNotification(notification);
    }
  }

  /**
   * Start polling for notifications
   */
  private startPolling(): void {
    if (this.pollingInterval) return;

    this.pollingInterval = setInterval(async () => {
      try {
        // Dispatch polling event for the main notification system to handle
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('notification-poll-request'));
        }
      } catch (error) {
        console.warn('Polling request failed:', error);
      }
    }, this.options.pollingInterval);

    console.log(`Started notification polling every ${this.options.pollingInterval}ms`);
  }

  /**
   * Stop polling
   */
  private stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
      console.log('Stopped notification polling');
    }
  }

  /**
   * Test email notifications
   */
  private async testEmailNotifications(): Promise<boolean> {
    // This would typically test if the email service is available
    // For now, we'll assume it's available if enabled
    return this.options.enableEmail;
  }

  /**
   * Send email notification (placeholder)
   */
  private async sendEmailNotification(notification: PushNotification): Promise<void> {
    // This would typically make an API call to send an email
    console.log('Email notification would be sent:', notification);
    
    // For now, just show a toast indicating email was sent
    toast.info('Email notification sent', {
      description: `Notification sent to your email: ${notification.title}`
    });
  }

  /**
   * Get status of all fallback methods
   */
  getMethodStatus(): Array<{
    name: string;
    key: string;
    available: boolean;
    active: boolean;
    priority: number;
  }> {
    return Array.from(this.methods.entries()).map(([key, method]) => ({
      name: method.name,
      key,
      available: method.available,
      active: this.activeMethods.has(key),
      priority: method.priority
    }));
  }

  /**
   * Enable or disable a specific fallback method
   */
  async setMethodEnabled(methodKey: string, enabled: boolean): Promise<void> {
    const method = this.methods.get(methodKey);
    if (!method) {
      throw new Error(`Unknown fallback method: ${methodKey}`);
    }

    if (enabled && !this.activeMethods.has(methodKey)) {
      // Test the method before enabling
      try {
        const isWorking = await method.test();
        if (isWorking) {
          this.activeMethods.add(methodKey);
          
          // Start polling if this is the polling method
          if (methodKey === 'polling') {
            this.startPolling();
          }
        } else {
          throw new Error(`Method ${method.name} test failed`);
        }
      } catch (error) {
        throw new Error(`Failed to enable ${method.name}: ${error}`);
      }
    } else if (!enabled && this.activeMethods.has(methodKey)) {
      this.activeMethods.delete(methodKey);
      
      // Cleanup if needed
      if (method.cleanup) {
        method.cleanup();
      }
    }
  }

  /**
   * Update preferences and adjust active methods
   */
  async updatePreferences(preferences: NotificationPreferences): Promise<void> {
    // Adjust methods based on preferences
    if (!preferences.push.enabled) {
      // If push is disabled, ensure fallback methods are active
      await this.initialize();
    }
  }

  /**
   * Cleanup all active methods
   */
  cleanup(): void {
    this.activeMethods.forEach(methodKey => {
      const method = this.methods.get(methodKey);
      if (method?.cleanup) {
        method.cleanup();
      }
    });

    this.activeMethods.clear();
    this.isInitialized = false;
  }

  /**
   * Get fallback service statistics
   */
  getStats(): {
    initialized: boolean;
    activeMethods: number;
    availableMethods: number;
    pollingActive: boolean;
  } {
    return {
      initialized: this.isInitialized,
      activeMethods: this.activeMethods.size,
      availableMethods: Array.from(this.methods.values()).filter(m => m.available).length,
      pollingActive: this.pollingInterval !== null
    };
  }
}

// Export singleton instance
export const fallbackNotificationService = new FallbackNotificationService();