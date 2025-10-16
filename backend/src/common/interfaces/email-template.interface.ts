export interface BookingEmailData {
  booking: BookingInfo;
  customer: CustomerInfo;
  business: BusinessInfo;
  service: ServiceInfo;
  staff?: StaffInfo;
  links?: EmailLinks;
}

export interface BookingInfo {
  id: string;
  reference: string;
  bookingNumber?: string;
  status?: BookingStatus;
  startTime: Date | string;
  endTime?: Date | string;
  timezone?: string;
  notes?: string;
  cancellationReason?: string;
  rescheduleReason?: string;
}

export interface CustomerInfo {
  name: string;
  email: string;
  phone?: string;
}

export interface BusinessInfo {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logo?: string;
  description?: string;
}

export interface ServiceInfo {
  name: string;
  duration?: number;
  price?: number;
  description?: string;
  category?: string;
}

export interface StaffInfo {
  name: string;
  email?: string;
  phone?: string;
  title?: string;
  photo?: string;
}

export interface EmailLinks {
  reschedule?: string;
  cancel?: string;
  calendar?: string;
  modify?: string;
  unsubscribe?: string;
  businessProfile?: string;
  support?: string;
  review?: string;
  rebookLink?: string;
}

export type BookingStatus =
  | 'approved'
  | 'pending'
  | 'cancelled'
  | 'completed'
  | 'no-show';

export interface TemplateValidationResult {
  isValid: boolean;
  errors: string[];
  warnings?: string[];
}

export interface EmailTemplateOptions {
  template: string;
  data: BookingEmailData;
  subject?: string;
  locale?: string;
  timezone?: string;
}

export interface ReminderEmailData extends BookingEmailData {
  reminder: {
    type: 'upcoming' | 'followup' | 'feedback';
    timeUntilAppointment?: string;
    customMessage?: string;
  };
}

export interface CancellationEmailData extends BookingEmailData {
  cancellation: {
    reason?: string;
    cancelledBy: 'customer' | 'business' | 'system';
    refundInfo?: RefundInfo;
    rebookingOptions?: boolean;
  };
}

export interface RefundInfo {
  amount: number;
  currency: string;
  method: string;
  processingTime: string;
  refundId?: string;
}

export interface RescheduleEmailData extends BookingEmailData {
  reschedule: {
    originalDateTime: Date | string;
    newDateTime: Date | string;
    reason?: string;
    requestedBy: 'customer' | 'business';
  };
}

export interface WelcomeEmailData {
  customer: CustomerInfo;
  business: BusinessInfo;
  links?: {
    login?: string;
    profile?: string;
    bookings?: string;
    support?: string;
  };
}

export interface PromotionalEmailData {
  customer: CustomerInfo;
  business: BusinessInfo;
  promotion: {
    title: string;
    description: string;
    discount?: {
      type: 'percentage' | 'fixed';
      value: number;
      currency?: string;
    };
    validUntil?: Date | string;
    terms?: string;
    promoCode?: string;
  };
  services?: ServiceInfo[];
  links?: {
    book?: string;
    unsubscribe?: string;
    terms?: string;
  };
}

export interface ReviewRequestEmailData extends BookingEmailData {
  review: {
    platform: string;
    url: string;
    incentive?: string;
    deadline?: Date | string;
  };
}

export interface EmailTemplateContext {
  locale: string;
  timezone: string;
  baseUrl: string;
  businessId: string;
  userId?: string;
  trackingParams?: Record<string, string>;
}

export interface EmailRenderOptions {
  minify?: boolean;
  inlineCss?: boolean;
  validateData?: boolean;
  context?: EmailTemplateContext;
}

export const EMAIL_TEMPLATE_TYPES = {
  BOOKING_CONFIRMATION: 'booking-confirmation',
  BOOKING_REMINDER: 'booking-reminder',
  BOOKING_CANCELLATION: 'booking-cancellation',
  BOOKING_RESCHEDULE: 'booking-reschedule',
  WELCOME: 'welcome',
  PROMOTIONAL: 'promotional',
  REVIEW_REQUEST: 'review-request',
  PAYMENT_CONFIRMATION: 'payment-confirmation',
  FEEDBACK_REQUEST: 'feedback-request',
  SUBSCRIPTION_EXPIRING: 'subscription-expiring',
  SUBSCRIPTION_EXPIRED: 'subscription-expired',
  PAYMENT_FAILED: 'payment-failed',
  PAYMENT_SUCCESS: 'payment-success',
  SUBSCRIPTION_UPGRADED: 'subscription-upgraded',
  SUBSCRIPTION_CANCELLED: 'subscription-cancelled',
} as const;

export type EmailTemplateType =
  (typeof EMAIL_TEMPLATE_TYPES)[keyof typeof EMAIL_TEMPLATE_TYPES];
