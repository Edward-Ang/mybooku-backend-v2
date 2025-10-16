export enum PlanType {
  FREE = 'free',
  PROFESSIONAL = 'professional',
  ENTERPRISE = 'enterprise',
}

export enum SubscriptionStatus {
  ACTIVE = 'active',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
  SUSPENDED = 'suspended',
  PENDING = 'pending',
  PAST_DUE = 'past_due'
}

export enum FeatureType {
  // Booking related features
  UNLIMITED_BOOKINGS = 'unlimited_bookings',
  BOOKING_HISTORY_EXTENDED = 'booking_history_extended',

  // Service related features
  UNLIMITED_SERVICES = 'unlimited_services',

  // Account management features
  SUB_ACCOUNTS = 'sub_accounts',
  MULTIPLE_BUSINESSES = 'multiple_businesses',

  // Availability features
  ADVANCED_AVAILABILITY = 'advanced_availability',

  // Notification features
  IN_APP_NOTIFICATIONS = 'in_app_notifications',
  PUSH_NOTIFICATIONS = 'push_notifications',

  // Analytics and reporting
  BASIC_ANALYTICS = 'basic_analytics',
  ADVANCED_ANALYTICS = 'advanced_analytics',

  // Integration features (TODO: Future development)
  PAYMENT_PROCESSING = 'payment_processing',
  GOOGLE_CALENDAR_SYNC = 'google_calendar_sync',
  CUSTOM_BRANDING = 'custom_branding',
  API_ACCESS = 'api_access',

  // Support features
  PRIORITY_SUPPORT = 'priority_support',
  PHONE_SUPPORT = 'phone_support',
}

export enum LimitType {
  BOOKINGS_PER_MONTH = 'bookings_per_month',
  SERVICES_TOTAL = 'services_total',
  SUB_ACCOUNTS_TOTAL = 'sub_accounts_total',
  BUSINESSES_TOTAL = 'businesses_total',
  BOOKING_HISTORY_DAYS = 'booking_history_days',
}

export interface PlanLimit {
  id: string;
  planId: string;
  limitType: LimitType;
  limitValue: number | null;
}

export interface SubscriptionPlan {
  id: string;
  planType: PlanType;
  name: string;
  description?: string;
  priceMonthly: number;
  priceYearly?: number;
  features: FeatureType[];
  limits: PlanLimit[];
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserSubscription {
  id: string;
  userId: string;
  planId: string;
  status: SubscriptionStatus;
  billingCycle: 'monthly' | 'yearly';
  startedAt: string;
  expiresAt?: string;
  cancelledAt?: string;
  scheduledDowngradePlanId?: string | null;
  scheduledDowngradeAt?: string | null;
  plan: SubscriptionPlan;
  createdAt: string;
  updatedAt: string;
}

export interface Usage {
  limitType: LimitType;
  currentUsage: number;
  limitValue: number | null;
  isLimitReached: boolean;
  periodStart: string;
  periodEnd: string;
}

export interface LimitCheckResult {
  allowed: boolean;
  currentCount?: number;
  currentUsage?: number;
  limit?: number | null;
  limitValue?: number | null;
  message?: string;
  planType?: PlanType;
}