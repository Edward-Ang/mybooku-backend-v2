'use client';

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { subscriptionApi } from '@/lib/subscription-api';
import { UserSubscription, PlanType } from '@/types/subscription';
import { Loader2, Crown, Zap, Building, Sparkle, AlertCircle, Calendar } from 'lucide-react';

interface BillingSubscriptionStatusProps {
  onUpgrade?: () => void;
  className?: string;
}

export function BillingSubscriptionStatus({ onUpgrade, className }: BillingSubscriptionStatusProps) {
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingDowngrade, setCancellingDowngrade] = useState(false);

  useEffect(() => {
    fetchSubscriptionData();
  }, []);

  const fetchSubscriptionData = async () => {
    try {
      setLoading(true);
      const subscriptionData = await subscriptionApi.getCurrentSubscription();

      // If no subscription, fetch the FREE plan and create a default subscription object
      if (!subscriptionData) {
        const freePlan = await subscriptionApi.getPlanByType(PlanType.FREE);
        const defaultSubscription: UserSubscription = {
          id: '',
          userId: '',
          planId: freePlan.id,
          status: 'active' as any,
          billingCycle: 'monthly',
          startedAt: new Date().toISOString(),
          plan: freePlan,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setSubscription(defaultSubscription);
      } else {
        setSubscription(subscriptionData);
      }
      setError(null);
    } catch (err: any) {
      console.error('Error loading subscription:', err);
      // If unauthorized, treat as no subscription
      if (err.status === 401) {
        setSubscription(null);
        setError(null);
      } else {
        setError(err.message || 'Failed to load subscription data');
      }
    } finally {
      setLoading(false);
    }
  };

  const getPlanIcon = (planType: PlanType) => {
    switch (planType) {
      case PlanType.FREE:
        return <Sparkle className="h-4 w-4" />;
      case PlanType.PROFESSIONAL:
        return <Zap className="h-4 w-4" />;
      case PlanType.ENTERPRISE:
        return <Crown className="h-4 w-4" />;
      default:
        return <Sparkle className="h-4 w-4" />;
    }
  };

  const getPlanColor = (planType: PlanType) => {
    switch (planType) {
      case PlanType.FREE:
        return 'bg-gray-100 text-gray-800';
      case PlanType.PROFESSIONAL:
        return 'bg-blue-100 text-blue-800';
      case PlanType.ENTERPRISE:
        return 'bg-purple-100 text-purple-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handleCancelDowngrade = async () => {
    try {
      setCancellingDowngrade(true);
      const updated = await subscriptionApi.cancelScheduledDowngrade();
      setSubscription(updated);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to cancel scheduled downgrade');
    } finally {
      setCancellingDowngrade(false);
    }
  };

  if (loading) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center justify-center p-6">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="ml-2">Loading subscription...</span>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="text-center text-red-600">
            <p>Error loading subscription: {error}</p>
            <Button
              variant="outline"
              onClick={fetchSubscriptionData}
              className="mt-2"
            >
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // This should not happen now since we default to FREE plan above
  if (!subscription) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="text-center">
            <p className="text-gray-600 mb-4">Unable to load subscription data</p>
            <Button onClick={fetchSubscriptionData} variant="outline">
              Retry
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {getPlanIcon(subscription.plan.planType)}
            <span>Current Plan</span>
          </div>
          <Badge className={getPlanColor(subscription.plan.planType)}>
            {subscription.plan.name}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Plan Details */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600 dark:text-gray-300">Billing Cycle</span>
            <span className="font-medium capitalize">{subscription.billingCycle}</span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600 dark:text-gray-300">Price</span>
            <span className="font-medium">
              {subscription.plan.planType === PlanType.FREE
                ? 'Free'
                : `$${subscription.plan.priceMonthly}/${subscription.billingCycle === 'monthly' ? 'month' : 'year'}`
              }
            </span>
          </div>
          {subscription.expiresAt && subscription.plan.planType !== PlanType.FREE && (
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600 dark:text-gray-300">Auto Renews</span>
              <span className="font-medium">
                {formatDate(new Date(subscription.expiresAt))}
              </span>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <Separator />
        <div className="flex justify-center">
          <Button onClick={onUpgrade} variant="outline" className="w-full">
            Change Plan
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}