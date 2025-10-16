/**
 * In-App Notification Types
 * Defines the core types for the in-app notification system with per-business state management
 */

export interface InAppNotification {
  id: string;
  type: 'booking_reminder' | 'booking_cancellation' | 'booking_created' | 'booking_updated' | 'emergency_alert' | 'payment_failure';
  title: string;
  message: string;
  bookingId?: string;
  businessId: string;
  userId: string;
  timestamp: number;
  read: boolean;
  readAt?: number;
  data?: {
    customerName?: string;
    serviceName?: string;
    appointmentTime?: string;
    bookingReference?: string;
    link?: string;
    attemptCount?: number;
  };
}

export interface BusinessNotificationPreferences {
  enabled: boolean;
  bookingReminders: boolean;
  bookingCancellations: boolean;
  bookingCreated: boolean;
  reminderTiming: number; // Minutes before appointment
}

export interface NotificationPreferences {
  inApp: BusinessNotificationPreferences;
  email: {
    bookingConfirmations: boolean;
    bookingReminders: boolean;
    cancellations: boolean;
    systemUpdates: boolean;
  };
  sms: {
    bookingReminders: boolean;
    emergencyAlerts: boolean;
  };
}

// Per-business notification state
export interface BusinessNotificationState {
  notifications: InAppNotification[];
  unreadCount: number;
  lastFetch: number;
  isLoading: boolean;
  error: string | null;
  preferences: BusinessNotificationPreferences;
  isUpdatingPreferences: boolean;
}

// Global notification state with per-business isolation
export interface NotificationState {
  businessStates: Map<string, BusinessNotificationState>;
  currentBusinessId: string | null;
  globalError: string | null;
  isInitialized: boolean;
}

// Week range for filtering
export interface WeekRange {
  startDate: Date;
  endDate: Date;
}

export interface NotificationContextType {
  // State
  notifications: InAppNotification[];
  unreadCount: number;
  preferences: BusinessNotificationPreferences;
  isLoading: boolean;
  isUpdatingPreferences: boolean;
  error: string | null;
  lastFetch: number;
  currentBusinessId: string | null;
  
  // Per-business actions
  loadNotifications: (businessId: string) => Promise<void>;
  markAsRead: (notificationId: string, businessId?: string) => Promise<void>;
  markAllAsRead: (businessId?: string) => Promise<void>;
  deleteNotification: (notificationId: string, businessId?: string) => Promise<void>;
  refreshNotifications: (businessId: string) => Promise<void>;
  
  // Preference management
  updatePreferences: (businessId: string, preferences: Partial<BusinessNotificationPreferences>) => Promise<void>;
  getPreferences: (businessId: string) => BusinessNotificationPreferences | null;
  
  // Badge management
  getBadgeCount: (businessId: string) => number;
  clearBadge: (businessId: string) => void;
  
  // Utility actions
  clearError: () => void;
  switchBusiness: (businessId: string) => void;
  setDialogOpen: (isOpen: boolean) => void;
  
  // Real-time updates
  subscribeToUpdates: (businessId: string) => () => void;
}

// Hook return type for useNotifications
export interface UseNotificationsResult {
  notifications: InAppNotification[];
  unreadCount: number;
  isLoading: boolean;
  error: string | null;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  refresh: () => Promise<void>;
  businessId?: string;
  setDialogOpen: (isOpen: boolean) => void;
  load: () => Promise<void>;
  subscribe: () => () => void;
}

// Action types for the reducer with per-business support
export type NotificationAction =
  | { type: 'SET_INITIALIZED'; payload: boolean }
  | { type: 'SET_CURRENT_BUSINESS'; payload: string | null }
  | { type: 'SET_GLOBAL_ERROR'; payload: string | null }
  | { type: 'INIT_BUSINESS_STATE'; payload: { businessId: string; state: BusinessNotificationState } }
  | { type: 'SET_BUSINESS_LOADING'; payload: { businessId: string; loading: boolean } }
  | { type: 'SET_BUSINESS_ERROR'; payload: { businessId: string; error: string | null } }
  | { type: 'SET_BUSINESS_NOTIFICATIONS'; payload: { businessId: string; notifications: InAppNotification[] } }
  | { type: 'SET_BUSINESS_UNREAD_COUNT'; payload: { businessId: string; count: number } }
  | { type: 'ADD_BUSINESS_NOTIFICATION'; payload: { businessId: string; notification: InAppNotification } }
  | { type: 'UPDATE_BUSINESS_NOTIFICATION'; payload: { businessId: string; id: string; updates: Partial<InAppNotification> } }
  | { type: 'DELETE_BUSINESS_NOTIFICATION'; payload: { businessId: string; notificationId: string } }
  | { type: 'MARK_BUSINESS_NOTIFICATION_READ'; payload: { businessId: string; notificationId: string } }
  | { type: 'MARK_ALL_BUSINESS_NOTIFICATIONS_READ'; payload: { businessId: string } }
  | { type: 'SET_BUSINESS_PREFERENCES'; payload: { businessId: string; preferences: BusinessNotificationPreferences } }
  | { type: 'SET_BUSINESS_UPDATING_PREFERENCES'; payload: { businessId: string; updating: boolean } }
  | { type: 'SET_BUSINESS_LAST_FETCH'; payload: { businessId: string; timestamp: number } }
  | { type: 'CLEAR_BUSINESS_ERROR'; payload: { businessId: string } }
  | { type: 'CLEAR_GLOBAL_ERROR' };

// Default business notification preferences
export const DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES: BusinessNotificationPreferences = {
  enabled: false,
  bookingReminders: false,
  bookingCancellations: false,
  bookingCreated: false,
  reminderTiming: 60, // 1 hour before appointment
};

// Default notification preferences (for backward compatibility)
export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  inApp: DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES,
  email: {
    bookingConfirmations: true,
    bookingReminders: true,
    cancellations: true,
    systemUpdates: false,
  },
  sms: {
    bookingReminders: false,
    emergencyAlerts: true,
  },
};

// Storage keys
export const NOTIFICATION_STORAGE_KEYS = {
  NOTIFICATIONS: 'notifications',
  PREFERENCES: 'notification_preferences',
  LAST_SYNC: 'notification_last_sync',
} as const;

// IndexedDB schema version
export const NOTIFICATION_DB_VERSION = 1;
export const NOTIFICATION_DB_NAME = 'NotificationDB';