/**
 * Notification Storage Utilities
 * Handles IndexedDB operations for offline notification support
 */

import { 
  PushNotification, 
  NotificationPreferences, 
  NOTIFICATION_DB_NAME, 
  NOTIFICATION_DB_VERSION,
  NOTIFICATION_STORAGE_KEYS,
  DEFAULT_NOTIFICATION_PREFERENCES
} from '@/types/notifications';

interface NotificationStore {
  id: string;
  type: 'booking_reminder' | 'booking_cancellation';
  title: string;
  message: string;
  bookingId: string;
  businessId: string;
  timestamp: number;
  read: boolean;
  synced: boolean;
  data: Record<string, any>;
}

interface PreferencesStore {
  id: 'user_preferences';
  preferences: NotificationPreferences;
  lastUpdated: number;
}

interface SyncStore {
  id: 'last_sync';
  timestamp: number;
}

class NotificationStorage {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  /**
   * Initialize IndexedDB connection
   */
  private async init(): Promise<void> {
    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !window.indexedDB) {
        reject(new Error('IndexedDB not supported'));
        return;
      }

      const request = indexedDB.open(NOTIFICATION_DB_NAME, NOTIFICATION_DB_VERSION);

      request.onerror = () => {
        reject(new Error('Failed to open IndexedDB'));
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // Create notifications store
        if (!db.objectStoreNames.contains('notifications')) {
          const notificationStore = db.createObjectStore('notifications', { keyPath: 'id' });
          notificationStore.createIndex('timestamp', 'timestamp', { unique: false });
          notificationStore.createIndex('businessId', 'businessId', { unique: false });
          notificationStore.createIndex('read', 'read', { unique: false });
          notificationStore.createIndex('synced', 'synced', { unique: false });
        }

        // Create preferences store
        if (!db.objectStoreNames.contains('preferences')) {
          db.createObjectStore('preferences', { keyPath: 'id' });
        }

        // Create sync store
        if (!db.objectStoreNames.contains('sync')) {
          db.createObjectStore('sync', { keyPath: 'id' });
        }
      };
    });

    return this.initPromise;
  }

  /**
   * Ensure database is initialized
   */
  private async ensureInit(): Promise<IDBDatabase> {
    await this.init();
    if (!this.db) {
      throw new Error('Database not initialized');
    }
    return this.db;
  }

  /**
   * Store a notification
   */
  async storeNotification(notification: PushNotification, synced = false): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readwrite');
    const store = transaction.objectStore('notifications');
    
    const notificationStore: NotificationStore = {
      ...notification,
      synced,
      data: notification.data || {}
    };

    return new Promise((resolve, reject) => {
      const request = store.put(notificationStore);
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to store notification'));
    });
  }

  /**
   * Get all notifications
   */
  async getNotifications(limit?: number): Promise<PushNotification[]> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readonly');
    const store = transaction.objectStore('notifications');
    const index = store.index('timestamp');

    return new Promise((resolve, reject) => {
      const request = index.openCursor(null, 'prev'); // Most recent first
      const notifications: PushNotification[] = [];
      let count = 0;

      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        
        if (cursor && (!limit || count < limit)) {
          const stored = cursor.value as NotificationStore;
          notifications.push({
            id: stored.id,
            type: stored.type,
            title: stored.title,
            message: stored.message,
            bookingId: stored.bookingId,
            businessId: stored.businessId,
            timestamp: stored.timestamp,
            read: stored.read,
            data: stored.data
          });
          count++;
          cursor.continue();
        } else {
          resolve(notifications);
        }
      };

      request.onerror = () => reject(new Error('Failed to get notifications'));
    });
  }

  /**
   * Get unread notifications count
   */
  async getUnreadCount(): Promise<number> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readonly');
    const store = transaction.objectStore('notifications');

    return new Promise((resolve, reject) => {
      const request = store.openCursor();
      let count = 0;
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        
        if (cursor) {
          const notification = cursor.value as NotificationStore;
          if (!notification.read) {
            count++;
          }
          cursor.continue();
        } else {
          resolve(count);
        }
      };

      request.onerror = () => reject(new Error('Failed to get unread count'));
    });
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readwrite');
    const store = transaction.objectStore('notifications');

    return new Promise((resolve, reject) => {
      const getRequest = store.get(notificationId);
      
      getRequest.onsuccess = () => {
        const notification = getRequest.result as NotificationStore;
        if (notification) {
          notification.read = true;
          notification.synced = false; // Mark as needing sync
          
          const putRequest = store.put(notification);
          putRequest.onsuccess = () => resolve();
          putRequest.onerror = () => reject(new Error('Failed to mark as read'));
        } else {
          reject(new Error('Notification not found'));
        }
      };
      
      getRequest.onerror = () => reject(new Error('Failed to get notification'));
    });
  }

  /**
   * Mark all notifications as read
   */
  async markAllAsRead(): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readwrite');
    const store = transaction.objectStore('notifications');

    return new Promise((resolve, reject) => {
      const request = store.openCursor();
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        
        if (cursor) {
          const notification = cursor.value as NotificationStore;
          if (!notification.read) {
            notification.read = true;
            notification.synced = false; // Mark as needing sync
            cursor.update(notification);
          }
          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(new Error('Failed to mark all as read'));
    });
  }

  /**
   * Delete a notification
   */
  async deleteNotification(notificationId: string): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readwrite');
    const store = transaction.objectStore('notifications');

    return new Promise((resolve, reject) => {
      const request = store.delete(notificationId);
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to delete notification'));
    });
  }

  /**
   * Get unsynced notifications
   */
  async getUnsyncedNotifications(): Promise<PushNotification[]> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readonly');
    const store = transaction.objectStore('notifications');

    return new Promise((resolve, reject) => {
      const request = store.openCursor();
      const notifications: PushNotification[] = [];
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        
        if (cursor) {
          const stored = cursor.value as NotificationStore;
          if (!stored.synced) {
            notifications.push({
              id: stored.id,
              type: stored.type,
              title: stored.title,
              message: stored.message,
              bookingId: stored.bookingId,
              businessId: stored.businessId,
              timestamp: stored.timestamp,
              read: stored.read,
              data: stored.data
            });
          }
          cursor.continue();
        } else {
          resolve(notifications);
        }
      };
      
      request.onerror = () => reject(new Error('Failed to get unsynced notifications'));
    });
  }

  /**
   * Mark notifications as synced
   */
  async markAsSynced(notificationIds: string[]): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications'], 'readwrite');
    const store = transaction.objectStore('notifications');

    const promises = notificationIds.map(id => {
      return new Promise<void>((resolve, reject) => {
        const getRequest = store.get(id);
        
        getRequest.onsuccess = () => {
          const notification = getRequest.result as NotificationStore;
          if (notification) {
            notification.synced = true;
            
            const putRequest = store.put(notification);
            putRequest.onsuccess = () => resolve();
            putRequest.onerror = () => reject(new Error(`Failed to mark ${id} as synced`));
          } else {
            resolve(); // Notification doesn't exist, consider it synced
          }
        };
        
        getRequest.onerror = () => reject(new Error(`Failed to get notification ${id}`));
      });
    });

    await Promise.all(promises);
  }

  /**
   * Store notification preferences
   */
  async storePreferences(preferences: NotificationPreferences): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['preferences'], 'readwrite');
    const store = transaction.objectStore('preferences');
    
    const preferencesStore: PreferencesStore = {
      id: 'user_preferences',
      preferences,
      lastUpdated: Date.now()
    };

    return new Promise((resolve, reject) => {
      const request = store.put(preferencesStore);
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to store preferences'));
    });
  }

  /**
   * Get notification preferences
   */
  async getPreferences(): Promise<NotificationPreferences> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['preferences'], 'readonly');
    const store = transaction.objectStore('preferences');

    return new Promise((resolve, reject) => {
      const request = store.get('user_preferences');
      
      request.onsuccess = () => {
        const result = request.result as PreferencesStore;
        resolve(result?.preferences || DEFAULT_NOTIFICATION_PREFERENCES);
      };
      
      request.onerror = () => reject(new Error('Failed to get preferences'));
    });
  }

  /**
   * Store last sync timestamp
   */
  async storeLastSync(timestamp: number): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['sync'], 'readwrite');
    const store = transaction.objectStore('sync');
    
    const syncStore: SyncStore = {
      id: 'last_sync',
      timestamp
    };

    return new Promise((resolve, reject) => {
      const request = store.put(syncStore);
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to store last sync'));
    });
  }

  /**
   * Get last sync timestamp
   */
  async getLastSync(): Promise<number> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['sync'], 'readonly');
    const store = transaction.objectStore('sync');

    return new Promise((resolve, reject) => {
      const request = store.get('last_sync');
      
      request.onsuccess = () => {
        const result = request.result as SyncStore;
        resolve(result?.timestamp || 0);
      };
      
      request.onerror = () => reject(new Error('Failed to get last sync'));
    });
  }

  /**
   * Clean up old notifications (older than 30 days)
   */
  async cleanupOldNotifications(): Promise<void> {
    const db = await this.ensureInit();
    
    const thirtyDaysAgo = Date.now() - (30 * 24 * 60 * 60 * 1000);
    const transaction = db.transaction(['notifications'], 'readwrite');
    const store = transaction.objectStore('notifications');
    const index = store.index('timestamp');

    return new Promise((resolve, reject) => {
      const request = index.openCursor(IDBKeyRange.upperBound(thirtyDaysAgo));
      
      request.onsuccess = (event) => {
        const cursor = (event.target as IDBRequest).result;
        
        if (cursor) {
          cursor.delete();
          cursor.continue();
        } else {
          resolve();
        }
      };

      request.onerror = () => reject(new Error('Failed to cleanup old notifications'));
    });
  }

  /**
   * Clear all data (for testing or reset)
   */
  async clearAll(): Promise<void> {
    const db = await this.ensureInit();
    
    const transaction = db.transaction(['notifications', 'preferences', 'sync'], 'readwrite');
    
    const promises = [
      new Promise<void>((resolve, reject) => {
        const request = transaction.objectStore('notifications').clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(new Error('Failed to clear notifications'));
      }),
      new Promise<void>((resolve, reject) => {
        const request = transaction.objectStore('preferences').clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(new Error('Failed to clear preferences'));
      }),
      new Promise<void>((resolve, reject) => {
        const request = transaction.objectStore('sync').clear();
        request.onsuccess = () => resolve();
        request.onerror = () => reject(new Error('Failed to clear sync'));
      })
    ];

    await Promise.all(promises);
  }
}

// Create singleton instance
export const notificationStorage = new NotificationStorage();

// Fallback localStorage implementation for when IndexedDB is not available
class LocalStorageNotificationStorage {
  async storeNotification(notification: PushNotification): Promise<void> {
    const stored = this.getStoredNotifications();
    stored.push(notification);
    localStorage.setItem(NOTIFICATION_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(stored));
  }

  async getNotifications(limit?: number): Promise<PushNotification[]> {
    const stored = this.getStoredNotifications();
    const sorted = stored.sort((a, b) => b.timestamp - a.timestamp);
    return limit ? sorted.slice(0, limit) : sorted;
  }

  async getUnreadCount(): Promise<number> {
    const stored = this.getStoredNotifications();
    return stored.filter(n => !n.read).length;
  }

  async markAsRead(notificationId: string): Promise<void> {
    const stored = this.getStoredNotifications();
    const notification = stored.find(n => n.id === notificationId);
    if (notification) {
      notification.read = true;
      localStorage.setItem(NOTIFICATION_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(stored));
    }
  }

  async markAllAsRead(): Promise<void> {
    const stored = this.getStoredNotifications();
    stored.forEach(n => n.read = true);
    localStorage.setItem(NOTIFICATION_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(stored));
  }

  async deleteNotification(notificationId: string): Promise<void> {
    const stored = this.getStoredNotifications();
    const filtered = stored.filter(n => n.id !== notificationId);
    localStorage.setItem(NOTIFICATION_STORAGE_KEYS.NOTIFICATIONS, JSON.stringify(filtered));
  }

  async storePreferences(preferences: NotificationPreferences): Promise<void> {
    localStorage.setItem(NOTIFICATION_STORAGE_KEYS.PREFERENCES, JSON.stringify(preferences));
  }

  async getPreferences(): Promise<NotificationPreferences> {
    const stored = localStorage.getItem(NOTIFICATION_STORAGE_KEYS.PREFERENCES);
    return stored ? JSON.parse(stored) : DEFAULT_NOTIFICATION_PREFERENCES;
  }

  private getStoredNotifications(): PushNotification[] {
    const stored = localStorage.getItem(NOTIFICATION_STORAGE_KEYS.NOTIFICATIONS);
    return stored ? JSON.parse(stored) : [];
  }
}

export const localStorageNotificationStorage = new LocalStorageNotificationStorage();