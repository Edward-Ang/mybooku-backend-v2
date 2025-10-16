/**
 * Notification system exports
 * Central export file for all notification-related types, constants, and enums
 */

// Type exports
export type {
  NotificationType as NotificationTypeUnion,
  NotificationPermissionState,
  NotificationStatus as NotificationStatusUnion,
  InAppNotification,
  NotificationData,
  NotificationPreferences,
  NotificationState,
  NotificationAction,
  GetNotificationsResponse,
  UpdatePreferencesRequest,
  UpdatePreferencesResponse,
  MarkAsReadRequest,
  MarkAsReadResponse,
  NotificationStore,
  PreferencesStore,
  NotificationContextType,
  NotificationDisplayOptions,
  NotificationError,
  NotificationPagination,
  NotificationFilters,
  NotificationSortOptions,
} from './types';

// Import types for internal use
import type {
  InAppNotification,
  NotificationPreferences,
  NotificationState,
} from './types';

// Enum exports
export {
  NotificationType,
  NotificationStatus,
  PermissionState,
  NotificationActionType,

  ErrorCode,
  NotificationPriority,
  NotificationCategory,
  SortField,
  SortDirection,
  StorageOperation,
  SyncStatus,
  ThemeMode,
  DeviceType,
  InteractionType,
  AnimationState,
  ConnectionStatus,
  DisplayMode,
  ReminderTiming,
  NotificationSource,
  DeliveryStatus,
} from './enums';

// Import enums for internal use
import {
  NotificationType,
  NotificationStatus,
  PermissionState,
} from './enums';

// Constants exports
export {
  NOTIFICATION_TYPES,
  NOTIFICATION_STATUS,
  PERMISSION_STATES,
  DEFAULT_NOTIFICATION_PREFERENCES,
  REMINDER_TIMING_OPTIONS,
  STORAGE_KEYS,
  INDEXEDDB_CONFIG,
  API_ENDPOINTS,
  NOTIFICATION_LIMITS,

  NOTIFICATION_DISPLAY,
  ERROR_CODES,
  ERROR_MESSAGES,
  RETRY_CONFIG,
  CACHE_CONFIG,
  THEME_CLASSES,
  ANIMATION_DURATIONS,
  BREAKPOINTS,
  TOUCH_CONFIG,
  A11Y_CONFIG,
  FEATURE_FLAGS,
} from './constants';

// Import constants for internal use
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
} from './constants';

// Utility type guards
export const isNotificationType = (value: string): value is NotificationType => {
  return Object.values(NotificationType).includes(value as NotificationType);
};

export const isNotificationStatus = (value: string): value is NotificationStatus => {
  return Object.values(NotificationStatus).includes(value as NotificationStatus);
};

export const isPermissionState = (value: string): value is PermissionState => {
  return [PermissionState.GRANTED, PermissionState.DENIED, PermissionState.DEFAULT].includes(value as PermissionState);
};

// Validation helpers
export const isValidNotification = (notification: any): notification is InAppNotification => {
  return (
    notification &&
    typeof notification.id === 'string' &&
    isNotificationType(notification.type) &&
    typeof notification.title === 'string' &&
    typeof notification.message === 'string' &&
    typeof notification.bookingId === 'string' &&
    typeof notification.businessId === 'string' &&
    typeof notification.timestamp === 'number' &&
    typeof notification.read === 'boolean'
  );
};

export const isValidPreferences = (preferences: any): preferences is NotificationPreferences => {
  return (
    preferences &&
    preferences.email &&
    preferences.push &&
    preferences.sms &&
    typeof preferences.email.bookingConfirmations === 'boolean' &&
    typeof preferences.email.bookingReminders === 'boolean' &&
    typeof preferences.email.cancellations === 'boolean' &&
    typeof preferences.email.systemUpdates === 'boolean' &&
    typeof preferences.push.bookingReminders === 'boolean' &&
    typeof preferences.push.bookingCancellations === 'boolean' &&
    typeof preferences.push.reminderTiming === 'number' &&
    typeof preferences.push.enabled === 'boolean' &&
    typeof preferences.sms.bookingReminders === 'boolean' &&
    typeof preferences.sms.emergencyAlerts === 'boolean'
  );
};

// Reducer exports
export {
  notificationReducer,
  initialNotificationState,
  notificationActions,
  notificationSelectors,
} from './reducer';

// Error handling exports
export {
  notificationErrorHandler,
  createNotificationError,
  retryWithBackoff,
  NotificationErrorHandler,
} from './error-handler';

// Fallback service exports
export {
  fallbackNotificationService,
  FallbackNotificationService,
} from './fallback-service';

// Default values
export const createDefaultNotificationState = (): NotificationState => ({
  notifications: [],
  unreadCount: 0,
  lastFetch: 0,
  isLoading: false,
  error: null,
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
});

export const createEmptyNotification = (overrides: Partial<InAppNotification> = {}): InAppNotification => ({
  id: '',
  type: NotificationType.BOOKING_REMINDER,
  title: '',
  message: '',
  bookingId: '',
  businessId: '',
  timestamp: Date.now(),
  read: false,
  status: NotificationStatus.UNREAD,
  data: {},
  ...overrides,
});