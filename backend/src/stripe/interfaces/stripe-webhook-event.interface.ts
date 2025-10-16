import Stripe from 'stripe';

export interface StripeWebhookEvent {
  id: string;
  type: string;
  data: {
    object: Stripe.Customer | Stripe.Subscription | Stripe.PaymentIntent | any;
    previous_attributes?: any;
  };
  created: number;
  livemode: boolean;
  pending_webhooks: number;
  request: {
    id: string | null;
    idempotency_key: string | null;
  };
}