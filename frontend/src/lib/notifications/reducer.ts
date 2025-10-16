/**
 * Notification state reducer
 * Handles all notification state updates and actions
 */

import {
  NotificationState,
  NotificationAction,
  InAppNotification,
  NotificationPreferences,
} from './types';
import {
  NotificationActionType,
  NotificationStatus,
} from './enums';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
} from './constants';

// Initial state
export const initialNotificationState: NotificationState = {
  notifications: [],
  unreadCount: 0,
  lastFetch: 0,
  isLoading: false,
  isUpdatingPreferences: false,
  error: null,
  preferences: DEFAULT_NOTIFICATION_PREFERENCES,
};

// Helper function to calculate unread count
const calculateUnreadCount = (notifications: InAppNotification[]): number => {
  return notifications.filter(notification => !notification.read).length;
};

// Helper function to update notification by ID
const updateNotificationById = (
  notifications: InAppNotification[],
  id: string,
  updates: Partial<InAppNotification>
): InAppNotification[] => {
  return notifications.map(notification =>
    notification.id === id
      ? { ...notification, ...updates }
      : notification
  );
};

// Helper function to merge preferences
const mergePreferences = (
  current: NotificationPreferences,
  updates: Partial<NotificationPreferences>
): NotificationPreferences => {
  return {
    email: {
      ...current.email,
      ...(updates.email || {}),
    },
    push: {
      ...current.push,
      ...(updates.push || {}),
    },
    sms: {
      ...current.sms,
      ...(updates.sms || {}),
    },
  };
};

// Main reducer function
export const notificationReducer = (
  state: NotificationState,
  action: NotificationAction
): NotificationState => {
  switch (action.type) {
    case NotificationActionType.SET_NOTIFICATIONS: {
      const notifications = action.payload;
      return {
        ...state,
        notifications,
        unreadCount: calculateUnreadCount(notifications),
        isLoading: false,
        error: null,
      };
    }

    case NotificationActionType.ADD_NOTIFICATION: {
      const newNotification = action.payload;
      const notifications = [newNotification, ...state.notifications];
      
      return {
        ...state,
        notifications,
        unreadCount: calculateUnreadCount(notifications),
        error: null,
      };
    }

    case NotificationActionType.MARK_AS_READ: {
      const notificationId = action.payload;
      const notifications = updateNotificationById(
        state.notifications,
        notificationId,
        { 
          read: true, 
          status: NotificationStatus.READ 
        }
      );

      return {
        ...state,
        notifications,
        unreadCount: calculateUnreadCount(notifications),
        error: null,
      };
    }

    case NotificationActionType.MARK_ALL_AS_READ: {
      const notifications = state.notifications.map(notification => ({
        ...notification,
        read: true,
        status: NotificationStatus.READ,
      }));

      return {
        ...state,
        notifications,
        unreadCount: 0,
        error: null,
      };
    }

    case NotificationActionType.DELETE_NOTIFICATION: {
      const notificationId = action.payload;
      const notifications = state.notifications.filter(
        notification => notification.id !== notificationId
      );

      return {
        ...state,
        notifications,
        unreadCount: calculateUnreadCount(notifications),
        error: null,
      };
    }

    case NotificationActionType.SET_LOADING: {
      return {
        ...state,
        isLoading: action.payload,
        error: action.payload ? null : state.error, // Clear error when starting to load
      };
    }

    case NotificationActionType.SET_ERROR: {
      return {
        ...state,
        error: action.payload,
        isLoading: false,
      };
    }

    case NotificationActionType.CLEAR_ERROR: {
      return {
        ...state,
        error: null,
      };
    }

    case NotificationActionType.SET_PREFERENCES: {
      return {
        ...state,
        preferences: action.payload,
        error: null,
      };
    }

    case NotificationActionType.SET_UPDATING_PREFERENCES: {
      return {
        ...state,
        isUpdatingPreferences: action.payload,
      };
    }

    case NotificationActionType.UPDATE_PREFERENCES: {
      const updatedPreferences = mergePreferences(state.preferences, action.payload);
      
      return {
        ...state,
        preferences: updatedPreferences,
        error: null,
      };
    }

    case NotificationActionType.SET_LAST_FETCH: {
      return {
        ...state,
        lastFetch: action.payload,
      };
    }

    default: {
      return state;
    }
  }
};

// Action creators for better type safety and reusability
export const notificationActions = {
  setNotifications: (notifications: InAppNotification[]): NotificationAction => ({
    type: NotificationActionType.SET_NOTIFICATIONS,
    payload: notifications,
  }),

  addNotification: (notification: InAppNotification): NotificationAction => ({
    type: NotificationActionType.ADD_NOTIFICATION,
    payload: notification,
  }),

  markAsRead: (notificationId: string): NotificationAction => ({
    type: NotificationActionType.MARK_AS_READ,
    payload: notificationId,
  }),

  markAllAsRead: (): NotificationAction => ({
    type: NotificationActionType.MARK_ALL_AS_READ,
  }),

  deleteNotification: (notificationId: string): NotificationAction => ({
    type: NotificationActionType.DELETE_NOTIFICATION,
    payload: notificationId,
  }),

  setLoading: (isLoading: boolean): NotificationAction => ({
    type: NotificationActionType.SET_LOADING,
    payload: isLoading,
  }),

  setError: (error: string | null): NotificationAction => ({
    type: NotificationActionType.SET_ERROR,
    payload: error,
  }),

  clearError: (): NotificationAction => ({
    type: NotificationActionType.CLEAR_ERROR,
  }),

  setPreferences: (preferences: NotificationPreferences): NotificationAction => ({
    type: NotificationActionType.SET_PREFERENCES,
    payload: preferences,
  }),

  setUpdatingPreferences: (isUpdating: boolean): NotificationAction => ({
    type: NotificationActionType.SET_UPDATING_PREFERENCES,
    payload: isUpdating,
  }),

  updatePreferences: (preferences: Partial<NotificationPreferences>): NotificationAction => ({
    type: NotificationActionType.UPDATE_PREFERENCES,
    payload: preferences,
  }),

  setLastFetch: (timestamp: number): NotificationAction => ({
    type: NotificationActionType.SET_LAST_FETCH,
    payload: timestamp,
  }),
};

// Selector functions for derived state
export const notificationSelectors = {
  getUnreadNotifications: (state: NotificationState): InAppNotification[] =>
    state.notifications.filter(notification => !notification.read),

  getReadNotifications: (state: NotificationState): InAppNotification[] =>
    state.notifications.filter(notification => notification.read),

  getNotificationsByType: (state: NotificationState, type: string): InAppNotification[] =>
    state.notifications.filter(notification => notification.type === type),

  getRecentNotifications: (state: NotificationState, limit: number = 10): InAppNotification[] =>
    state.notifications
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit),

  hasUnreadNotifications: (state: NotificationState): boolean =>
    state.unreadCount > 0,

  isNotificationEnabled: (state: NotificationState, category: keyof NotificationPreferences): boolean => {
    const categoryPrefs = state.preferences[category];
    return Object.values(categoryPrefs).some(value => value === true);
  },

  getInAppNotificationSettings: (state: NotificationState) => state.preferences.inApp,

  getEmailNotificationSettings: (state: NotificationState) => state.preferences.email,

  getSmsNotificationSettings: (state: NotificationState) => state.preferences.sms,
};