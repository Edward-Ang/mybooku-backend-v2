/**
 * Enums for the in-app notifications system
 * Provides type-safe enumeration values for notification types, states, and actions
 */

// Notification Type Enum
export enum NotificationType {
  BOOKING_REMINDER = 'booking_reminder',
  BOOKING_CANCELLATION = 'booking_cancellation',
  BOOKING_CREATED = 'booking_created',
  BOOKING_UPDATED = 'booking_updated',
  EMERGENCY_ALERT = 'emergency_alert',
}

// Notification Status Enum
export enum NotificationStatus {
  UNREAD = 'unread',
  READ = 'read',
  ARCHIVED = 'archived',
}

// Permission State Enum
export enum PermissionState {
  GRANTED = 'granted',
  DENIED = 'denied',
  DEFAULT = 'default',
}

// Notification Action Type Enum
export enum NotificationActionType {
  SET_NOTIFICATIONS = 'SET_NOTIFICATIONS',
  ADD_NOTIFICATION = 'ADD_NOTIFICATION',
  MARK_AS_READ = 'MARK_AS_READ',
  MARK_ALL_AS_READ = 'MARK_ALL_AS_READ',
  DELETE_NOTIFICATION = 'DELETE_NOTIFICATION',
  SET_LOADING = 'SET_LOADING',
  SET_ERROR = 'SET_ERROR',
  CLEAR_ERROR = 'CLEAR_ERROR',
  UPDATE_PREFERENCES = 'UPDATE_PREFERENCES',
  SET_PREFERENCES = 'SET_PREFERENCES',
  SET_UPDATING_PREFERENCES = 'SET_UPDATING_PREFERENCES',
  SET_LAST_FETCH = 'SET_LAST_FETCH',
}



// Error Code Enum
export enum ErrorCode {
  STORAGE_ERROR = 'STORAGE_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
  INVALID_NOTIFICATION = 'INVALID_NOTIFICATION',
  UNAUTHORIZED = 'UNAUTHORIZED',
  BUSINESS_NOT_FOUND = 'BUSINESS_NOT_FOUND',
  NOTIFICATION_NOT_FOUND = 'NOTIFICATION_NOT_FOUND',
  PREFERENCES_UPDATE_FAILED = 'PREFERENCES_UPDATE_FAILED',
}

// Notification Priority Enum
export enum NotificationPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent',
}

// Notification Category Enum
export enum NotificationCategory {
  IN_APP = 'in_app',
  EMAIL = 'email',
  SMS = 'sms',
}

// Sort Field Enum
export enum SortField {
  TIMESTAMP = 'timestamp',
  TYPE = 'type',
  STATUS = 'status',
  PRIORITY = 'priority',
}

// Sort Direction Enum
export enum SortDirection {
  ASC = 'asc',
  DESC = 'desc',
}

// Storage Operation Enum
export enum StorageOperation {
  CREATE = 'create',
  READ = 'read',
  UPDATE = 'update',
  DELETE = 'delete',
}

// Sync Status Enum
export enum SyncStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

// Theme Mode Enum
export enum ThemeMode {
  LIGHT = 'light',
  DARK = 'dark',
  SYSTEM = 'system',
}

// Device Type Enum
export enum DeviceType {
  MOBILE = 'mobile',
  TABLET = 'tablet',
  DESKTOP = 'desktop',
}

// Interaction Type Enum
export enum InteractionType {
  CLICK = 'click',
  TAP = 'tap',
  SWIPE = 'swipe',
  KEYBOARD = 'keyboard',
}

// Animation State Enum
export enum AnimationState {
  IDLE = 'idle',
  ENTERING = 'entering',
  ENTERED = 'entered',
  EXITING = 'exiting',
  EXITED = 'exited',
}

// Connection Status Enum
export enum ConnectionStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  SLOW = 'slow',
}

// Notification Display Mode Enum
export enum DisplayMode {
  DROPDOWN = 'dropdown',
  MODAL = 'modal',
  INLINE = 'inline',
  TOAST = 'toast',
}

// Reminder Timing Enum
export enum ReminderTiming {
  FIFTEEN_MINUTES = 15,
  THIRTY_MINUTES = 30,
  ONE_HOUR = 60,
  TWO_HOURS = 120,
  FOUR_HOURS = 240,
  TWENTY_FOUR_HOURS = 1440,
  FORTY_EIGHT_HOURS = 2880,
}

// Notification Source Enum
export enum NotificationSource {
  SYSTEM = 'system',
  BOOKING = 'booking',
  USER = 'user',
  EXTERNAL = 'external',
}

// Delivery Status Enum
export enum DeliveryStatus {
  PENDING = 'pending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  FAILED = 'failed',
  EXPIRED = 'expired',
}