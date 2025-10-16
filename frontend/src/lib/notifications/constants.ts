/**
 * Constants and enums for the in-app notifications system
 * Defines notification types, timing, storage keys, and configuration values
 */

// Notification Types
export const NOTIFICATION_TYPES = {
  BOOKING_REMINDER: 'booking_reminder',
  BOOKING_CANCELLATION: 'booking_cancellation',
} as const;

// Notification Status
export const NOTIFICATION_STATUS = {
  UNREAD: 'unread',
  READ: 'read',
  ARCHIVED: 'archived',
} as const;

// Permission States
export const PERMISSION_STATES = {
  GRANTED: 'granted',
  DENIED: 'denied',
  DEFAULT: 'default',
} as const;

// Default Notification Preferences
export const DEFAULT_NOTIFICATION_PREFERENCES = {
  email: {
    bookingConfirmations: true,
    bookingReminders: true,
    cancellations: true,
    systemUpdates: false,
  },
  push: {
    bookingReminders: true,
    bookingCancellations: true,
    reminderTiming: 60, // 1 hour in minutes
    enabled: false, // Will be updated based on browser permission
  },
  sms: {
    bookingReminders: false,
    emergencyAlerts: true,
  },
} as const;

// Reminder Timing Options (in minutes)
export const REMINDER_TIMING_OPTIONS = [
  { label: '15 minutes', value: 15 },
  { label: '30 minutes', value: 30 },
  { label: '1 hour', value: 60 },
  { label: '2 hours', value: 120 },
  { label: '4 hours', value: 240 },
  { label: '24 hours', value: 1440 },
  { label: '48 hours', value: 2880 },
] as const;

// Storage Keys
export const STORAGE_KEYS = {
  NOTIFICATIONS: 'notifications',
  PREFERENCES: 'notification_preferences',
  LAST_FETCH: 'notifications_last_fetch',
  SUBSCRIPTION: 'push_subscription',
  PERMISSION_STATE: 'notification_permission',
} as const;

// IndexedDB Configuration
export const INDEXEDDB_CONFIG = {
  DATABASE_NAME: 'NotificationsDB',
  VERSION: 1,
  STORES: {
    NOTIFICATIONS: 'notifications',
    PREFERENCES: 'preferences',
    SUBSCRIPTIONS: 'subscriptions',
  },
} as const;

// API Endpoints
export const API_ENDPOINTS = {
  NOTIFICATIONS: '/notifications',
  PREFERENCES: '/notifications/preferences',
  SUBSCRIPTION: '/notifications/subscription',
  MARK_READ: '/notifications/mark-read',
} as const;

// Notification Limits
export const NOTIFICATION_LIMITS = {
  MAX_STORED_NOTIFICATIONS: 1000,
  DROPDOWN_DISPLAY_COUNT: 10,
  PAGE_SIZE: 20,
  CLEANUP_THRESHOLD: 30, // Days
} as const;



// Notification Display Configuration
export const NOTIFICATION_DISPLAY = {
  DEFAULT_ICON: '/favicon-32x32.png',
  DEFAULT_BADGE: '/favicon-16x16.png',
  REQUIRE_INTERACTION: true,
  SILENT: false,
  TAG_PREFIX: 'booking-',
} as const;

// Error Codes
export const ERROR_CODES = {
  STORAGE_ERROR: 'STORAGE_ERROR',
  NETWORK_ERROR: 'NETWORK_ERROR',
  INVALID_NOTIFICATION: 'INVALID_NOTIFICATION',
  UNAUTHORIZED: 'UNAUTHORIZED',
  BUSINESS_NOT_FOUND: 'BUSINESS_NOT_FOUND',
  NOTIFICATION_NOT_FOUND: 'NOTIFICATION_NOT_FOUND',
  PREFERENCES_UPDATE_FAILED: 'PREFERENCES_UPDATE_FAILED',
} as const;

// Error Messages
export const ERROR_MESSAGES = {
  [ERROR_CODES.STORAGE_ERROR]: 'Failed to store notification data locally.',
  [ERROR_CODES.NETWORK_ERROR]: 'Network error occurred while fetching notifications.',
  [ERROR_CODES.INVALID_NOTIFICATION]: 'Invalid notification data received.',
  [ERROR_CODES.UNAUTHORIZED]: 'You are not authorized to view these notifications.',
  [ERROR_CODES.BUSINESS_NOT_FOUND]: 'Business not found.',
  [ERROR_CODES.NOTIFICATION_NOT_FOUND]: 'Notification not found.',
  [ERROR_CODES.PREFERENCES_UPDATE_FAILED]: 'Failed to update notification preferences.',
} as const;

// Retry Configuration
export const RETRY_CONFIG = {
  MAX_RETRIES: 3,
  INITIAL_DELAY: 1000, // 1 second
  BACKOFF_MULTIPLIER: 2,
  MAX_DELAY: 30000, // 30 seconds
} as const;

// Cache Configuration
export const CACHE_CONFIG = {
  NOTIFICATIONS_TTL: 5 * 60 * 1000, // 5 minutes
  PREFERENCES_TTL: 30 * 60 * 1000, // 30 minutes
  SUBSCRIPTION_TTL: 24 * 60 * 60 * 1000, // 24 hours
} as const;

// Theme-related Constants
export const THEME_CLASSES = {
  LIGHT: {
    NOTIFICATION_ICON: 'text-gray-600 hover:text-gray-800',
    BADGE: 'bg-red-500 text-white',
    DROPDOWN: 'bg-white border-gray-200 shadow-lg',
    NOTIFICATION_ITEM: 'hover:bg-gray-50',
  },
  DARK: {
    NOTIFICATION_ICON: 'text-gray-400 hover:text-gray-200',
    BADGE: 'bg-red-500 text-white',
    DROPDOWN: 'bg-gray-800 border-gray-700 shadow-xl',
    NOTIFICATION_ITEM: 'hover:bg-gray-700',
  },
} as const;

// Animation Durations
export const ANIMATION_DURATIONS = {
  FADE_IN: 200,
  FADE_OUT: 150,
  SLIDE_IN: 300,
  SLIDE_OUT: 200,
  BOUNCE: 400,
} as const;

// Responsive Breakpoints
export const BREAKPOINTS = {
  MOBILE: 768,
  TABLET: 1024,
  DESKTOP: 1280,
} as const;

// Touch Interaction Constants
export const TOUCH_CONFIG = {
  MIN_TOUCH_TARGET: 44, // Minimum touch target size in pixels
  SWIPE_THRESHOLD: 50, // Minimum distance for swipe gesture
  TAP_TIMEOUT: 300, // Maximum time for tap gesture
} as const;

// Accessibility Constants
export const A11Y_CONFIG = {
  LIVE_REGION_DELAY: 100, // Delay before announcing changes
  FOCUS_TRAP_DELAY: 50, // Delay for focus management
  ARIA_LABELS: {
    NOTIFICATION_ICON: 'Notifications',
    UNREAD_COUNT: 'unread notifications',
    MARK_AS_READ: 'Mark as read',
    DELETE_NOTIFICATION: 'Delete notification',
    VIEW_ALL: 'View all notifications',
  },
} as const;

// Feature Flags
export const FEATURE_FLAGS = {
  ENABLE_IN_APP_NOTIFICATIONS: true,
  ENABLE_NOTIFICATION_ACTIONS: true,
  ENABLE_OFFLINE_STORAGE: true,
  ENABLE_NOTIFICATION_GROUPING: true,
  ENABLE_RICH_NOTIFICATIONS: true,
} as const;