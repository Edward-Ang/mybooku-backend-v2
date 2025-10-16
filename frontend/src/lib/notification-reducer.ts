/**
 * Notification Reducer
 * Handles state updates for the per-business notification system
 */

import { 
  NotificationState, 
  NotificationAction, 
  InAppNotification,
  BusinessNotificationState,
  DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES 
} from '@/types/notifications';

export const initialNotificationState: NotificationState = {
  businessStates: new Map(),
  currentBusinessId: null,
  globalError: null,
  isInitialized: false,
};

const createInitialBusinessState = (): BusinessNotificationState => ({
  notifications: [],
  unreadCount: 0,
  lastFetch: 0,
  isLoading: false,
  error: null,
  preferences: DEFAULT_BUSINESS_NOTIFICATION_PREFERENCES,
  isUpdatingPreferences: false,
});

export function notificationReducer(
  state: NotificationState, 
  action: NotificationAction
): NotificationState {
  switch (action.type) {
    case 'SET_INITIALIZED':
      return {
        ...state,
        isInitialized: action.payload,
      };

    case 'SET_CURRENT_BUSINESS':
      return {
        ...state,
        currentBusinessId: action.payload,
      };

    case 'SET_GLOBAL_ERROR':
      return {
        ...state,
        globalError: action.payload,
      };

    case 'CLEAR_GLOBAL_ERROR':
      return {
        ...state,
        globalError: null,
      };

    case 'INIT_BUSINESS_STATE': {
      const newBusinessStates = new Map(state.businessStates);
      newBusinessStates.set(action.payload.businessId, action.payload.state);
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'SET_BUSINESS_LOADING': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        isLoading: action.payload.loading,
        error: action.payload.loading ? null : businessState.error,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'SET_BUSINESS_ERROR': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        error: action.payload.error,
        isLoading: false,
        isUpdatingPreferences: false,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'CLEAR_BUSINESS_ERROR': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId);
      if (businessState) {
        newBusinessStates.set(action.payload.businessId, {
          ...businessState,
          error: null,
        });
      }
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'SET_BUSINESS_NOTIFICATIONS': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        notifications: action.payload.notifications,
        unreadCount: action.payload.notifications.filter(n => !n.read).length,
        isLoading: false,
        error: null,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'SET_BUSINESS_UNREAD_COUNT': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        unreadCount: action.payload.count,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'ADD_BUSINESS_NOTIFICATION': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      const newNotifications = [action.payload.notification, ...businessState.notifications];
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        notifications: newNotifications,
        unreadCount: newNotifications.filter(n => !n.read).length,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'UPDATE_BUSINESS_NOTIFICATION': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId);
      if (businessState) {
        const updatedNotifications = businessState.notifications.map(notification =>
          notification.id === action.payload.id
            ? { ...notification, ...action.payload.updates }
            : notification
        );
        newBusinessStates.set(action.payload.businessId, {
          ...businessState,
          notifications: updatedNotifications,
          unreadCount: updatedNotifications.filter(n => !n.read).length,
        });
      }
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'DELETE_BUSINESS_NOTIFICATION': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId);
      if (businessState) {
        const filteredNotifications = businessState.notifications.filter(
          notification => notification.id !== action.payload.notificationId
        );
        newBusinessStates.set(action.payload.businessId, {
          ...businessState,
          notifications: filteredNotifications,
          unreadCount: filteredNotifications.filter(n => !n.read).length,
        });
      }
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'MARK_BUSINESS_NOTIFICATION_READ': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId);
      if (businessState) {
        const updatedNotifications = businessState.notifications.map(notification =>
          notification.id === action.payload.notificationId
            ? { ...notification, read: true, readAt: Date.now() }
            : notification
        );
        newBusinessStates.set(action.payload.businessId, {
          ...businessState,
          notifications: updatedNotifications,
          unreadCount: updatedNotifications.filter(n => !n.read).length,
        });
      }
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'MARK_ALL_BUSINESS_NOTIFICATIONS_READ': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId);
      if (businessState) {
        const updatedNotifications = businessState.notifications.map(notification => ({
          ...notification,
          read: true,
          readAt: Date.now(),
        }));
        newBusinessStates.set(action.payload.businessId, {
          ...businessState,
          notifications: updatedNotifications,
          unreadCount: 0,
        });
      }
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'SET_BUSINESS_PREFERENCES': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        preferences: action.payload.preferences,
        isUpdatingPreferences: false,
        error: null,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'SET_BUSINESS_UPDATING_PREFERENCES': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        isUpdatingPreferences: action.payload.updating,
        error: action.payload.updating ? null : businessState.error,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    case 'SET_BUSINESS_LAST_FETCH': {
      const newBusinessStates = new Map(state.businessStates);
      const businessState = newBusinessStates.get(action.payload.businessId) || createInitialBusinessState();
      newBusinessStates.set(action.payload.businessId, {
        ...businessState,
        lastFetch: action.payload.timestamp,
      });
      return {
        ...state,
        businessStates: newBusinessStates,
      };
    }

    default:
      return state;
  }
}

/**
 * Helper function to generate unique notification IDs
 */
export function generateNotificationId(): string {
  return `notification_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Helper function to create a new notification with default values
 */
export function createNotification(
  notification: Omit<InAppNotification, 'id' | 'timestamp'>
): InAppNotification {
  return {
    ...notification,
    id: generateNotificationId(),
    timestamp: Date.now(),
  };
}