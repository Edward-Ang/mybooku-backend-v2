/**
 * Notification Synchronization
 * Handles syncing notifications between local storage and server
 */

import { PushNotification, NotificationPreferences } from '@/types/notifications';
import { notificationStorage, localStorageNotificationStorage } from './notification-storage';

// Mock API endpoints - these would be replaced with actual API calls
interface NotificationAPI {
  getNotifications: (lastSync: number) => Promise<PushNotification[]>;
  updateNotificationStatus: (updates: { id: string; read: boolean }[]) => Promise<void>;
  updatePreferences: (preferences: NotificationPreferences) => Promise<void>;
  getPreferences: () => Promise<NotificationPreferences>;
}

class NotificationSyncService {
  private isOnline: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private syncInProgress: boolean = false;
  private retryCount: number = 0;
  private maxRetries: number = 3;
  private retryDelay: number = 1000; // Start with 1 second

  constructor() {
    // Listen for online/offline events
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.handleOnline.bind(this));
      window.addEventListener('offline', this.handleOffline.bind(this));
    }
  }

  private handleOnline(): void {
    this.isOnline = true;
    this.retryCount = 0;
    // Trigger sync when coming back online
    this.syncWithServer().catch(console.error);
  }

  private handleOffline(): void {
    this.isOnline = false;
  }

  /**
   * Check if we can use IndexedDB or fall back to localStorage
   */
  private async getStorage() {
    try {
      // Try to use IndexedDB first
      await notificationStorage.getNotifications(1);
      return notificationStorage;
    } catch (error) {
      console.warn('IndexedDB not available, falling back to localStorage:', error);
      return localStorageNotificationStorage;
    }
  }

  /**
   * Sync notifications with the server
   */
  async syncWithServer(): Promise<void> {
    if (!this.isOnline || this.syncInProgress) {
      return;
    }

    this.syncInProgress = true;

    try {
      const storage = await this.getStorage();
      const lastSync = await this.getLastSyncTimestamp();
      
      // Get new notifications from server
      await this.syncNotificationsFromServer(storage, lastSync);
      
      // Sync local changes to server
      await this.syncLocalChangesToServer(storage);
      
      // Update last sync timestamp
      await this.updateLastSyncTimestamp();
      
      this.retryCount = 0;
    } catch (error) {
      console.error('Sync failed:', error);
      await this.handleSyncError(error);
    } finally {
      this.syncInProgress = false;
    }
  }

  /**
   * Sync notifications from server to local storage
   */
  private async syncNotificationsFromServer(
    storage: typeof notificationStorage | typeof localStorageNotificationStorage,
    lastSync: number
  ): Promise<void> {
    try {
      // This would be replaced with actual API call
      const serverNotifications = await this.mockGetNotificationsFromServer(lastSync);
      
      // Store new notifications locally
      for (const notification of serverNotifications) {
        await storage.storeNotification(notification);
      }
    } catch (error) {
      throw new Error(`Failed to sync from server: ${error}`);
    }
  }

  /**
   * Sync local changes to server
   */
  private async syncLocalChangesToServer(
    storage: typeof notificationStorage | typeof localStorageNotificationStorage
  ): Promise<void> {
    try {
      // Get unsynced notifications (only available in IndexedDB version)
      if ('getUnsyncedNotifications' in storage) {
        let unsyncedNotifications: PushNotification[] = [];
        
        try {
          unsyncedNotifications = await storage.getUnsyncedNotifications();
        } catch (error) {
          console.warn('Failed to get unsynced notifications, skipping sync:', error);
          return; // Skip sync if we can't get unsynced notifications
        }
        
        if (unsyncedNotifications.length > 0) {
          // Group by operation type
          const readUpdates = unsyncedNotifications
            .filter(n => n.read)
            .map(n => ({ id: n.id, read: n.read }));
          
          // Send read status updates to server
          if (readUpdates.length > 0) {
            try {
              await this.mockUpdateNotificationStatus(readUpdates);
              
              // Mark as synced
              const syncedIds = readUpdates.map(u => u.id);
              if ('markAsSynced' in storage) {
                await storage.markAsSynced(syncedIds);
              }
            } catch (error) {
              console.warn('Failed to sync read status to server:', error);
              // Don't throw here, allow other sync operations to continue
            }
          }
        }
      }
    } catch (error) {
      console.warn('Sync to server failed:', error);
      // Don't throw here to prevent breaking the entire sync process
    }
  }

  /**
   * Handle sync errors with exponential backoff
   */
  private async handleSyncError(error: unknown): Promise<void> {
    this.retryCount++;
    
    if (this.retryCount <= this.maxRetries) {
      const delay = this.retryDelay * Math.pow(2, this.retryCount - 1);
      console.log(`Retrying sync in ${delay}ms (attempt ${this.retryCount}/${this.maxRetries})`);
      
      setTimeout(() => {
        this.syncWithServer().catch(console.error);
      }, delay);
    } else {
      console.error('Max sync retries exceeded:', error);
      this.retryCount = 0;
    }
  }

  /**
   * Get last sync timestamp
   */
  private async getLastSyncTimestamp(): Promise<number> {
    try {
      const storage = await this.getStorage();
      if ('getLastSync' in storage) {
        return await storage.getLastSync();
      }
      
      // Fallback to localStorage
      const stored = localStorage.getItem('notification_last_sync');
      return stored ? parseInt(stored, 10) : 0;
    } catch (error) {
      console.warn('Failed to get last sync timestamp:', error);
      return 0;
    }
  }

  /**
   * Update last sync timestamp
   */
  private async updateLastSyncTimestamp(): Promise<void> {
    const timestamp = Date.now();
    
    try {
      const storage = await this.getStorage();
      if ('storeLastSync' in storage) {
        await storage.storeLastSync(timestamp);
      } else {
        // Fallback to localStorage
        localStorage.setItem('notification_last_sync', timestamp.toString());
      }
    } catch (error) {
      console.warn('Failed to update last sync timestamp:', error);
    }
  }

  /**
   * Sync preferences with server
   */
  async syncPreferences(preferences: NotificationPreferences): Promise<void> {
    if (!this.isOnline) {
      // Store locally for later sync
      const storage = await this.getStorage();
      await storage.storePreferences(preferences);
      return;
    }

    try {
      // Send to server
      await this.mockUpdatePreferences(preferences);
      
      // Store locally
      const storage = await this.getStorage();
      await storage.storePreferences(preferences);
    } catch (error) {
      // Store locally even if server sync fails
      const storage = await this.getStorage();
      await storage.storePreferences(preferences);
      throw error;
    }
  }

  /**
   * Get preferences with server sync
   */
  async getPreferences(): Promise<NotificationPreferences> {
    const storage = await this.getStorage();
    
    if (!this.isOnline) {
      // Return local preferences when offline
      return await storage.getPreferences();
    }

    try {
      // Try to get from server first
      const serverPreferences = await this.mockGetPreferences();
      
      // Store locally
      await storage.storePreferences(serverPreferences);
      
      return serverPreferences;
    } catch (error) {
      console.warn('Failed to get preferences from server, using local:', error);
      return await storage.getPreferences();
    }
  }

  /**
   * Force a full sync
   */
  async forceSyncWithServer(): Promise<void> {
    this.syncInProgress = false; // Reset sync flag
    this.retryCount = 0;
    await this.syncWithServer();
  }

  /**
   * Check if sync is needed (based on time since last sync)
   */
  async isSyncNeeded(maxAge: number = 5 * 60 * 1000): Promise<boolean> {
    const lastSync = await this.getLastSyncTimestamp();
    return Date.now() - lastSync > maxAge;
  }

  /**
   * Clean up old notifications
   */
  async cleanupOldNotifications(): Promise<void> {
    try {
      const storage = await this.getStorage();
      if ('cleanupOldNotifications' in storage) {
        await storage.cleanupOldNotifications();
      }
    } catch (error) {
      console.warn('Failed to cleanup old notifications:', error);
    }
  }

  // Mock API methods - these would be replaced with actual API calls
  private async mockGetNotificationsFromServer(lastSync: number): Promise<PushNotification[]> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Return empty array for now - would be replaced with actual API call
    return [];
  }

  private async mockUpdateNotificationStatus(updates: { id: string; read: boolean }[]): Promise<void> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Would be replaced with actual API call
    console.log('Mock: Updating notification status on server:', updates);
  }

  private async mockUpdatePreferences(preferences: NotificationPreferences): Promise<void> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Would be replaced with actual API call
    console.log('Mock: Updating preferences on server:', preferences);
  }

  private async mockGetPreferences(): Promise<NotificationPreferences> {
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 100));
    
    // Would be replaced with actual API call
    const storage = await this.getStorage();
    return await storage.getPreferences();
  }
}

// Create singleton instance
export const notificationSyncService = new NotificationSyncService();

// Export for testing
export { NotificationSyncService };