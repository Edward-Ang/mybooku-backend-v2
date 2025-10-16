'use client';

import React, { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { subscriptionApi } from '@/lib/subscription-api';
import { UserSubscription, Usage, PlanType } from '@/types/subscription';
import { Loader2, Crown, Zap, Building, TrendingUp } from 'lucide-react';

interface SubscriptionStatusProps {
  onUpgrade?: () => void;
}

export function SubscriptionStatus({ onUpgrade }: SubscriptionStatusProps) {
  const [subscription, setSubscription] = useState<UserSubscription | null>(null);
  const [usage, setUsage] = useState<Usage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchSubscriptionData();
  }, []);

  const fetchSubscriptionData = async () => {
    try {
      setLoading(true);
      const [subscriptionData, usageData] = await Promise.all([
        subscriptionApi.getCurrentSubscription(),
        subscriptionApi.getUserUsage(),
      ]);

      setSubscription(subscriptionData);
      setUsage(usageData);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load subscription data');
    } finally {
      setLoading(false);
    }
  };

  const getPlanIcon = (planType: PlanType) => {
    switch (planType) {
      case PlanType.FREE:
        return <Building className="h-4 w-4" />;
      case PlanType.PROFESSIONAL:
        return <Zap className="h-4 w-4" />;
      case PlanType.ENTERPRISE:
        return <Crown className="h-4 w-4" />;
      default:
        return <Building className="h-4 w-4" />;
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

  const formatLimitType = (limitType: string): string => {
    return limitType
      .replace(/_/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
  };

  const getUsagePercentage = (currentUsage: number, limitValue: number | null): number => {
    if (limitValue === null) return 0; // Unlimited
    return Math.min((currentUsage / limitValue) * 100, 100);
  };

  const getUsageColor = (percentage: number): string => {
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 75) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-6">
          <Loader2 className="h-6 w-6 animate-spin" />
          <span className="ml-2">Loading subscription...</span>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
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

  if (!subscription) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="text-center">
            <p className="text-gray-600 mb-4">No active subscription found</p>
            <Button onClick={onUpgrade}>
              Get Started
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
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
            <span className="text-sm text-gray-600">Billing Cycle</span>
            <span className="font-medium capitalize">{subscription.billingCycle}</span>
          </div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">Price</span>
            <span className="font-medium">
              {subscription.plan.planType === PlanType.FREE
                ? 'Free'
                : `$${subscription.plan.priceMonthly}/${subscription.billingCycle === 'monthly' ? 'month' : 'year'}`
              }
            </span>
          </div>
          {subscription.expiresAt && (
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-gray-600">Expires</span>
              <span className="font-medium">
                {formatDate(new Date(subscription.expiresAt))}
              </span>
            </div>
          )}
        </div>

        <Separator />

        {/* Usage Limits */}
        <div>
          <h4 className="font-medium mb-4 flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Usage & Limits
          </h4>
          <div className="space-y-4">
            {usage.map((item) => {
              const percentage = getUsagePercentage(item.currentUsage, item.limitValue);
              const isUnlimited = item.limitValue === null;

              return (
                <div key={item.limitType} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span>{formatLimitType(item.limitType)}</span>
                    <span className={item.isLimitReached ? 'text-red-600 font-medium' : ''}>
                      {item.currentUsage} {isUnlimited ? '' : `/ ${item.limitValue}`}
                      {isUnlimited && <span className="text-green-600 ml-1">(Unlimited)</span>}
                    </span>
                  </div>
                  {!isUnlimited && (
                    <Progress
                      value={percentage}
                      className="h-2"
                    />
                  )}
                  {item.isLimitReached && (
                    <p className="text-xs text-red-600">
                      Limit reached. Consider upgrading your plan.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        {subscription.plan.planType !== PlanType.ENTERPRISE && (
          <>
            <Separator />
            <div className="flex justify-center">
              <Button onClick={onUpgrade} className="w-full">
                Upgrade Plan
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}