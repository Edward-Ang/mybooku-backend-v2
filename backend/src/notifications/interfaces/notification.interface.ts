import { InAppNotification } from '../entities';
import { NotificationType } from '../enum';

export interface CreateNotificationRequest {
  businessId: string;
  userId?: string; // Optional: specific user, otherwise all business users
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, any>;
  bookingId?: string;
  customerId?: string;
}

export interface NotificationResponse {
  notifications: InAppNotification[];
  unreadCount: number;
  totalCount: number;
  hasMore: boolean;
}

export interface NotificationFilters {
  businessId: string;
  userId: string;
  currentWeekOnly?: boolean;
  unreadOnly?: boolean;
  type?: NotificationType;
  limit?: number;
  offset?: number;
}
