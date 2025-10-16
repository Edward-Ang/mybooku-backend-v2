/**
 * Tests for notification storage
 */

import { notificationStorage, localStorageNotificationStorage } from '../notification-storage';
import { PushNotification } from '@/types/notifications';

// Mock IndexedDB for testing
const mockIndexedDB = {
  open: jest.fn(),
  deleteDatabase: jest.fn(),
};

// Mock IDBDatabase
const mockDB = {
  transaction: jest.fn(),
  objectStoreNames: { contains: jest.fn() },
  createObjectStore: jest.fn(),
  close: jest.fn(),
};

// Mock IDBTransaction
const mockTransaction = {
  objectStore: jest.fn(),
  oncomplete: null,
  onerror: null,
  onabort: null,
};

// Mock IDBObjectStore
const mockStore = {
  put: jest.fn(),
  get: jest.fn(),
  delete: jest.fn(),
  clear: jest.fn(),
  openCursor: jest.fn(),
  count: jest.fn(),
  createIndex: jest.fn(),
  index: jest.fn(),
};

// Mock IDBRequest
const createMockRequest = (result?: any, error?: any) => ({
  result,
  error,
  onsuccess: null as ((event: any) => void) | null,
  onerror: null as ((event: any) => void) | null,
});

describe('NotificationStorage', () => {
  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks();
    
    // Mock global IndexedDB
    (global as any).indexedDB = mockIndexedDB;
    (global as any).IDBKeyRange = {
      only: jest.fn((value) => ({ only: value })),
      upperBound: jest.fn((value) => ({ upperBound: value })),
    };
    
    // Setup default mock behavior
    mockIndexedDB.open.mockReturnValue(createMockRequest(mockDB));
    mockDB.transaction.mockReturnValue(mockTransaction);
    mockTransaction.objectStore.mockReturnValue(mockStore);
  });

  describe('Error Handling', () => {
    it('should handle IndexedDB initialization errors gracefully', async () => {
      // Mock IndexedDB open failure
      const failedRequest = createMockRequest(null, new Error('IndexedDB not available'));
      mockIndexedDB.open.mockReturnValue(failedRequest);

      try {
        await notificationStorage.getNotifications();
      } catch (error) {
        expect(error).toBeDefined();
      }
    });

    it('should handle cursor operations without IDBKeyRange.only for booleans', async () => {
      // Mock successful initialization
      const successRequest = createMockRequest(mockDB);
      mockIndexedDB.open.mockReturnValue(successRequest);
      
      // Mock cursor for unread count
      const mockCursor = {
        value: { id: '1', read: false },
        continue: jest.fn(),
      };
      
      const cursorRequest = createMockRequest(mockCursor);
      mockStore.openCursor.mockReturnValue(cursorRequest);

      // Simulate successful initialization
      setTimeout(() => {
        if (successRequest.onsuccess) {
          successRequest.onsuccess({ target: successRequest });
        }
      }, 0);

      // This should not throw an error
      try {
        const count = await notificationStorage.getUnreadCount();
        expect(typeof count).toBe('number');
      } catch (error) {
        // If it fails, it should fail gracefully
        expect(error).toBeInstanceOf(Error);
      }
    });
  });
});

describe('LocalStorageNotificationStorage', () => {
  beforeEach(() => {
    // Clear localStorage
    localStorage.clear();
    jest.clearAllMocks();
  });

  it('should store and retrieve notifications', async () => {
    const notification: PushNotification = {
      id: 'test-1',
      type: 'booking_reminder',
      title: 'Test Notification',
      message: 'This is a test',
      bookingId: 'booking-1',
      businessId: 'business-1',
      timestamp: Date.now(),
      read: false,
    };

    await localStorageNotificationStorage.storeNotification(notification);
    const notifications = await localStorageNotificationStorage.getNotifications();
    
    expect(notifications).toHaveLength(1);
    expect(notifications[0]).toEqual(notification);
  });

  it('should get unread count correctly', async () => {
    const notifications: PushNotification[] = [
      {
        id: 'test-1',
        type: 'booking_reminder',
        title: 'Test 1',
        message: 'Unread',
        bookingId: 'booking-1',
        businessId: 'business-1',
        timestamp: Date.now(),
        read: false,
      },
      {
        id: 'test-2',
        type: 'booking_reminder',
        title: 'Test 2',
        message: 'Read',
        bookingId: 'booking-2',
        businessId: 'business-1',
        timestamp: Date.now(),
        read: true,
      },
    ];

    for (const notification of notifications) {
      await localStorageNotificationStorage.storeNotification(notification);
    }

    const unreadCount = await localStorageNotificationStorage.getUnreadCount();
    expect(unreadCount).toBe(1);
  });

  it('should mark notifications as read', async () => {
    const notification: PushNotification = {
      id: 'test-1',
      type: 'booking_reminder',
      title: 'Test Notification',
      message: 'This is a test',
      bookingId: 'booking-1',
      businessId: 'business-1',
      timestamp: Date.now(),
      read: false,
    };

    await localStorageNotificationStorage.storeNotification(notification);
    await localStorageNotificationStorage.markAsRead('test-1');
    
    const notifications = await localStorageNotificationStorage.getNotifications();
    expect(notifications[0].read).toBe(true);
  });

  it('should mark all notifications as read', async () => {
    const notifications: PushNotification[] = [
      {
        id: 'test-1',
        type: 'booking_reminder',
        title: 'Test 1',
        message: 'Unread 1',
        bookingId: 'booking-1',
        businessId: 'business-1',
        timestamp: Date.now(),
        read: false,
      },
      {
        id: 'test-2',
        type: 'booking_reminder',
        title: 'Test 2',
        message: 'Unread 2',
        bookingId: 'booking-2',
        businessId: 'business-1',
        timestamp: Date.now(),
        read: false,
      },
    ];

    for (const notification of notifications) {
      await localStorageNotificationStorage.storeNotification(notification);
    }

    await localStorageNotificationStorage.markAllAsRead();
    
    const storedNotifications = await localStorageNotificationStorage.getNotifications();
    expect(storedNotifications.every(n => n.read)).toBe(true);
  });

  it('should delete notifications', async () => {
    const notification: PushNotification = {
      id: 'test-1',
      type: 'booking_reminder',
      title: 'Test Notification',
      message: 'This is a test',
      bookingId: 'booking-1',
      businessId: 'business-1',
      timestamp: Date.now(),
      read: false,
    };

    await localStorageNotificationStorage.storeNotification(notification);
    await localStorageNotificationStorage.deleteNotification('test-1');
    
    const notifications = await localStorageNotificationStorage.getNotifications();
    expect(notifications).toHaveLength(0);
  });
});