import { ApiError } from './api';
import {
  UserSubscription,
  SubscriptionPlan,
  Usage,
  LimitCheckResult,
  PlanType,
  LimitType,
  FeatureType
} from '@/types/subscription';

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

async function apiCall(endpoint: string, options: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  const token = typeof window !== 'undefined' ? localStorage.getItem("access_token") : null;

  const config: RequestInit = {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...options.headers,
    },
  };

  if (options.body) {
    config.body = JSON.stringify(options.body);
  }

  try {
    const response = await fetch(`${API_URL}${endpoint}`, config);

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new ApiError(
        errorData?.message || `HTTP error! status: ${response.status}`,
        response.status,
        errorData
      );
    }

    // Handle empty responses (204 No Content or empty body)
    const text = await response.text();
    if (!text) {
      return null;
    }

    try {
      return JSON.parse(text);
    } catch (e) {
      throw new Error('Invalid JSON response from server');
    }
  } catch (error) {
    if (error instanceof TypeError && error.message.includes('fetch')) {
      throw new Error('Network connection failed. Please check your internet connection.');
    }
    throw error;
  }
}

export const subscriptionApi = {
  // Plan management
  async getAllPlans(): Promise<SubscriptionPlan[]> {
    return apiCall('/subscriptions/plans');
  },

  async getFormattedPlans(): Promise<any[]> {
    return apiCall('/subscriptions/plans/formatted');
  },

  async getPlanByType(planType: PlanType): Promise<SubscriptionPlan> {
    return apiCall(`/subscriptions/plans/${planType}`);
  },

  // Subscription management
  async getCurrentSubscription(): Promise<UserSubscription | null> {
    try {
      return await apiCall('/subscriptions/current');
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async createSubscription(data: {
    planType: PlanType;
    billingCycle?: 'monthly' | 'yearly';
    expiresAt?: string;
  }): Promise<UserSubscription> {
    return apiCall('/subscriptions', { method: 'POST', body: data });
  },

  async updateSubscription(
    subscriptionId: string,
    data: {
      planType?: PlanType;
      status?: string;
      billingCycle?: 'monthly' | 'yearly';
      expiresAt?: string;
      cancelledAt?: string;
    }
  ): Promise<UserSubscription> {
    return apiCall(`/subscriptions/${subscriptionId}`, { method: 'PATCH', body: data });
  },

  // Usage tracking
  async getUserUsage(): Promise<Usage[]> {
    return apiCall('/subscriptions/usage');
  },

  async checkLimit(data: {
    limitType: LimitType;
    businessId?: string;
  }): Promise<LimitCheckResult> {
    return apiCall('/subscriptions/check-limit', { method: 'POST', body: data });
  },

  // Business limit check
  async checkBusinessLimit(): Promise<LimitCheckResult> {
    return apiCall('/subscriptions/limits/businesses');
  },

  // Service limit check (requires businessId)
  async checkServiceLimit(businessId: string): Promise<LimitCheckResult> {
    return apiCall(`/subscriptions/limits/services/${businessId}`);
  },

  // Sub-account limit check (requires businessId)
  async checkSubAccountLimit(businessId: string): Promise<LimitCheckResult> {
    return apiCall(`/subscriptions/limits/sub-accounts/${businessId}`);
  },

  // Get limit info for a specific limit type
  async getLimitInfo(limitType: LimitType): Promise<{ currentCount: number; limit: number | null; planType: string }> {
    return apiCall(`/subscriptions/limits/${limitType}`);
  },

  // Booking-specific limit checks
  async checkBookingPerMonthLimit(businessId?: string): Promise<LimitCheckResult> {
    return apiCall('/subscriptions/check-limit', {
      method: 'POST',
      body: { limitType: LimitType.BOOKINGS_PER_MONTH, businessId }
    });
  },

  async checkBookingHistoryLimit(): Promise<{ historyDays: number | null; unlimited: boolean }> {
    const result = await apiCall('/subscriptions/check-limit', {
      method: 'POST',
      body: { limitType: LimitType.BOOKING_HISTORY_DAYS }
    });
    return {
      historyDays: result.limitValue,
      unlimited: result.limitValue === null
    };
  },

  async hasFeature(feature: FeatureType): Promise<{ hasAccess: boolean; feature: FeatureType }> {
    return apiCall(`/subscriptions/features/${feature}`);
  },

  async incrementUsage(data: {
    limitType: LimitType;
    businessId?: string;
    incrementBy?: number;
  }): Promise<{ success: boolean }> {
    return apiCall('/subscriptions/increment-usage', { method: 'POST', body: data });
  },

  // Stripe integration
  async createSubscriptionWithStripe(data: {
    planType: PlanType;
    paymentMethodId?: string;
    billingCycle?: 'monthly' | 'yearly';
  }): Promise<{ subscription: UserSubscription; clientSecret?: string }> {
    return apiCall('/subscriptions/stripe/create', { method: 'POST', body: data });
  },

  async upgradeSubscription(planType: PlanType, priceId: string): Promise<UserSubscription> {
    return apiCall('/subscriptions/upgrade', { method: 'POST', body: { planType, priceId } });
  },

  async scheduleDowngrade(planType: PlanType, priceId: string): Promise<UserSubscription> {
    return apiCall('/subscriptions/downgrade', { method: 'POST', body: { planType, priceId } });
  },

  async cancelScheduledDowngrade(): Promise<UserSubscription> {
    return apiCall('/subscriptions/downgrade/cancel', { method: 'POST' });
  },

  async cancelSubscription(): Promise<UserSubscription> {
    return apiCall('/subscriptions/cancel', { method: 'POST' });
  },

  async getBillingHistory(): Promise<{
    id: string;
    date: string;
    description: string;
    amount: number;
    status: 'paid' | 'pending' | 'failed';
    planName: string;
    billingCycle: 'monthly' | 'yearly';
  }[]> {
    return apiCall('/subscriptions/billing-history');
  },

  async getInvoices(): Promise<any[]> {
    return apiCall('/subscriptions/invoices');
  },

  async getInvoice(invoiceId: string): Promise<any> {
    return apiCall(`/subscriptions/invoices/${invoiceId}`);
  },

  async retryPayment(): Promise<{
    success: boolean;
    message: string;
    invoice?: {
      id: string;
      amount: number;
      status: string;
    };
  }> {
    return apiCall('/subscriptions/retry-payment', { method: 'POST' });
  },

  async simulatePaymentFailure(attemptCount: number): Promise<{
    success: boolean;
    message: string;
    subscription: any;
  }> {
    return apiCall('/subscriptions/test/simulate-payment-failure', {
      method: 'POST',
      body: { attemptCount },
    });
  },
};

// Stripe API
const STRIPE_API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8888";

export const stripeApi = {
  async createSetupIntent(): Promise<{ clientSecret: string }> {
    return apiCall('/stripe/setup-intents', { method: 'POST' });
  },

  async attachPaymentMethod(data: {
    customerId: string;
    paymentMethodId: string;
    setAsDefault?: boolean; // Deprecated: Always set to true, kept for backwards compatibility
  }): Promise<any> {
    return apiCall('/stripe/payment-methods/attach', { method: 'POST', body: data });
  },

  async getPaymentMethods(): Promise<any[]> {
    return apiCall('/stripe/payment-methods');
  },

  async detachPaymentMethod(paymentMethodId: string): Promise<{ success: boolean }> {
    return apiCall(`/stripe/payment-methods/${paymentMethodId}`, { method: 'DELETE' });
  },

  async getCustomer(): Promise<any> {
    return apiCall('/stripe/customers/me');
  },

  async createCustomer(data: { email: string; name: string }): Promise<any> {
    return apiCall('/stripe/customers', { method: 'POST', body: data });
  },

  async createCheckoutSession(data: {
    priceId: string;
    successUrl: string;
    cancelUrl: string;
    billingCycle?: 'monthly' | 'yearly';
    metadata?: Record<string, any>;
  }): Promise<{ id: string; url: string }> {
    return apiCall('/stripe/checkout-sessions', { method: 'POST', body: data });
  },

  async createBillingPortalSession(returnUrl?: string): Promise<{ url: string }> {
    return apiCall('/stripe/billing-portal', {
      method: 'POST',
      body: { returnUrl: returnUrl || window.location.href },
    });
  },
};