'use client';

import { useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertCircle, CreditCard, X } from 'lucide-react';
import { stripeApi } from '@/lib/subscription-api';
import { toast } from 'sonner';

interface PaymentFailureBannerProps {
  subscription: any;
}

export function PaymentFailureBanner({ subscription }: PaymentFailureBannerProps) {
  const [dismissed, setDismissed] = useState(false);
  const [updatingPayment, setUpdatingPayment] = useState(false);

  if (dismissed || subscription.status !== 'past_due') {
    return null;
  }

  const failureCount = subscription.paymentFailureCount || 0;
  const gracePeriodEndsAt = subscription.gracePeriodEndsAt ? new Date(subscription.gracePeriodEndsAt) : null;
  const daysLeft = gracePeriodEndsAt
    ? Math.ceil((gracePeriodEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
    : null;

  const handleUpdatePayment = async () => {
    try {
      setUpdatingPayment(true);
      const { url } = await stripeApi.createBillingPortalSession();
      // Use replace() to ensure it opens in the same tab
      window.location.replace(url);
    } catch (error: any) {
      toast.error(error.message || 'Failed to open billing portal');
      setUpdatingPayment(false);
    }
  };

  // Determine message and urgency based on failure count
  let variant: 'default' | 'destructive' = 'default';
  let title = '';
  let message = '';

  if (failureCount <= 1) {
    variant = 'default';
    title = "We couldn't process your payment";
    message = "Stripe will automatically retry in a few days. To avoid interruption, please check your card details (expiry date, available funds, or bank restrictions) and update your payment method if necessary.";
  } else if (failureCount === 2) {
    variant = 'default';
    title = 'Payment retry unsuccessful';
    message = "We tried again but your payment didn't go through. Please update your payment method to avoid service interruption.";
  } else if (failureCount === 3) {
    variant = 'default';
    title = 'Action needed: Update your payment method';
    message = "We've tried multiple times without success. Please update your payment method immediately to maintain your subscription.";
  } else if (daysLeft !== null) {
    variant = 'default';
    title = `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left to update payment`;
    message = `Your payment method needs attention. Update it within ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} to keep full access to your subscription.`;
  } else {
    variant = 'default';
    title = 'Final attempt: Update payment';
    message = 'This is our final attempt to process your payment. Please update your payment method immediately.';
  }

  return (
    <Alert
      variant={variant}
      className="relative border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-950/30"
    >
      <Button
        variant="ghost"
        size="sm"
        className="absolute right-2 top-2 h-6 w-6 p-0 hover:bg-amber-100 dark:hover:bg-amber-900/50"
        onClick={() => setDismissed(true)}
      >
        <X className="h-4 w-4 text-amber-700 dark:text-amber-300" />
      </Button>
      <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
      <AlertTitle className="text-amber-900 dark:text-amber-100">{title}</AlertTitle>
      <AlertDescription className="mt-2 text-amber-800 dark:text-amber-200">
        <p className="mb-4">{message}</p>
        <Button
          onClick={handleUpdatePayment}
          disabled={updatingPayment}
          variant="outline"
          size="sm"
          className="border-amber-600 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:border-amber-500 dark:bg-amber-900 dark:text-amber-100 dark:hover:bg-amber-800"
        >
          {updatingPayment ? 'Opening...' : 'Update Payment Method'}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
