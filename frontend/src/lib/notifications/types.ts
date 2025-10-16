/**
 * Core notification types and interfaces for in-app notifications system
 * Supports booking reminders, cancellations, and enhanced notification preferences
 */

// Re-export from main types file
export type {
  InAppNotification,
  NotificationPreferences,
  NotificationState,
  NotificationAction,
  NotificationContextType,
} from '@/types/notifications';

// Additional types specific to the notification system
export type NotificationType = 'booking_reminder' | 'booking_cancellation' | 'booking_created' | 'booking_updated' | 'emergency_alert';
export type NotificationPermissionState = 'granted' | 'denied' | 'default';
export type NotificationStatus = 'unread' | 'read' | 'archived';

// API Response Interfaces
export interface GetNotificationsResponse {
  notifications: InAppNotification[];
  total: number;
  unreadCount: number;
  hasMore: boolean;
}

export interface UpdatePreferencesRequest {
  businessId: string;
  preferences: Partial<NotificationPreferences>;
}

export interface UpdatePreferencesResponse {
  success: boolean;
  preferences: NotificationPreferences;
}

export interface MarkAsReadRequest {
  notificationId: string;
}

export interface MarkAsReadResponse {
  success: boolean;
}

// Storage Interfaces
export interface NotificationStore {
  notifications: InAppNotification[];
  lastSync: number;
  version: number;
}

export interface PreferencesStore {
  preferences: NotificationPreferences;
  businessId: string;
  lastUpdated: number;
}

// Display and UI Types
export interface NotificationDisplayOptions {
  showBadge: boolean;
  autoMarkRead: boolean;
  maxVisible: number;
  groupByType: boolean;
}

export interface NotificationError {
  code: string;
  message: string;
  details?: string;
  recoverable?: boolean;
  retryable?: boolean;
  fallbackAvailable?: boolean;
}

export interface NotificationPagination {
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
}

export interface NotificationFilters {
  businessId: string;
  type?: NotificationType;
  status?: NotificationStatus;
  dateFrom?: Date;
  dateTo?: Date;
  currentWeekOnly?: boolean;
}

export interface NotificationSortOptions {
  field: 'timestamp' | 'type' | 'status';
  direction: 'asc' | 'desc';
}

// Data transformation types
export interface NotificationData {
  customerName?: string;
  serviceName?: string;
  appointmentTime?: string;
  bookingReference?: string;
  [key: string]: any;
}