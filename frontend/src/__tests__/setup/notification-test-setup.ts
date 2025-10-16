/**
 * Notification Test Setup
 * Global setup for notification system tests
 */

import '@testing-library/jest-dom';
import 'jest-axe/extend-expect';

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
};

// Mock ResizeObserver
global.ResizeObserver = class ResizeObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
};

// Mock matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

// Mock performance.now for consistent timing tests
Object.defineProperty(window, 'performance', {
  writable: true,
  value: {
    now: jest.fn(() => Date.now()),
  },
});

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

// Mock sessionStorage
const sessionStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'sessionStorage', {
  value: sessionStorageMock,
});

// Mock Notification API
Object.defineProperty(window, 'Notification', {
  value: {
    permission: 'granted',
    requestPermission: jest.fn().mockResolvedValue('granted'),
  },
});

// Mock fetch globally
global.fetch = jest.fn();

// Mock console methods to reduce noise in tests
const originalError = console.error;
const originalWarn = console.warn;

beforeEach(() => {
  // Reset all mocks before each test
  jest.clearAllMocks();
  
  // Reset localStorage mock
  localStorageMock.getItem.mockClear();
  localStorageMock.setItem.mockClear();
  localStorageMock.removeItem.mockClear();
  localStorageMock.clear.mockClear();
  
  // Reset sessionStorage mock
  sessionStorageMock.getItem.mockClear();
  sessionStorageMock.setItem.mockClear();
  sessionStorageMock.removeItem.mockClear();
  sessionStorageMock.clear.mockClear();
  
  // Reset fetch mock
  (global.fetch as jest.Mock).mockClear();
  
  // Suppress console errors/warnings during tests unless explicitly needed
  console.error = jest.fn();
  console.warn = jest.fn();
});

afterEach(() => {
  // Restore console methods
  console.error = originalError;
  console.warn = originalWarn;
});

// Global test utilities
export const createMockNotification = (overrides = {}) => ({
  id: 'test-notification-id',
  businessId: 'test-business-id',
  userId: 'test-user-id',
  type: 'booking_reminder',
  title: 'Test Notification',
  message: 'Test notification message',
  read: false,
  timestamp: Date.now(),
  data: {
    customerName: 'Test Customer',
    serviceName: 'Test Service',
  },
  ...overrides,
});

export const createMockPreferences = (overrides = {}) => ({
  enabled: true,
  bookingReminders: true,
  bookingCancellations: true,
  bookingCreated: true,
  bookingUpdates: true,
  emergencyAlerts: true,
  reminderTiming: 30,
  showBadgeCount: true,
  autoMarkReadOnView: false,
  ...overrides,
});

export const mockApiResponse = (data: any, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(data),
  text: () => Promise.resolve(JSON.stringify(data)),
});

export const waitForNextTick = () => new Promise(resolve => setTimeout(resolve, 0));

// Custom matchers for notification testing
expect.extend({
  toHaveNotificationCount(received, expected) {
    const notifications = received.notifications || received;
    const count = Array.isArray(notifications) ? notifications.length : 0;
    
    const pass = count === expected;
    
    if (pass) {
      return {
        message: () => `Expected not to have ${expected} notifications, but got ${count}`,
        pass: true,
      };
    } else {
      return {
        message: () => `Expected to have ${expected} notifications, but got ${count}`,
        pass: false,
      };
    }
  },
  
  toHaveUnreadCount(received, expected) {
    const unreadCount = received.unreadCount || 0;
    const pass = unreadCount === expected;
    
    if (pass) {
      return {
        message: () => `Expected not to have ${expected} unread notifications, but got ${unreadCount}`,
        pass: true,
      };
    } else {
      return {
        message: () => `Expected to have ${expected} unread notifications, but got ${unreadCount}`,
        pass: false,
      };
    }
  },
});

// Extend Jest matchers type
declare global {
  namespace jest {
    interface Matchers<R> {
      toHaveNotificationCount(expected: number): R;
      toHaveUnreadCount(expected: number): R;
    }
  }
}