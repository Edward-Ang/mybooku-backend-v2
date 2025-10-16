'use client';

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { subscriptionApi, stripeApi } from '@/lib/subscription-api';
import { SubscriptionPlan, PlanType, FeatureType, UserSubscription } from '@/types/subscription';
import { Check, Crown, Zap, Building, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface PlanComparisonProps {
  onSelectPlan?: (planType: PlanType) => void;
  currentSubscription?: UserSubscription | null;
  enableCheckout?: boolean;
}

export function PlanComparison({ onSelectPlan, currentSubscription, enableCheckout = false }: PlanComparisonProps) {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingPlan, setProcessingPlan] = useState<PlanType | null>(null);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      const data = await subscriptionApi.getAllPlans();
      setPlans(data);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load plans');
    } finally {
      setLoading(false);
    }
  };

  const getPlanIcon = (planType: PlanType) => {
    switch (planType) {
      case PlanType.FREE:
        return <Building className="h-5 w-5" />;
      case PlanType.PROFESSIONAL:
        return <Zap className="h-5 w-5" />;
      case PlanType.ENTERPRISE:
        return <Crown className="h-5 w-5" />;
      default:
        return <Building className="h-5 w-5" />;
    }
  };

  const getPlanColor = (planType: PlanType) => {
    switch (planType) {
      case PlanType.FREE:
        return 'border-gray-200';
      case PlanType.PROFESSIONAL:
        return 'border-blue-500 shadow-lg ring-1 ring-blue-500';
      case PlanType.ENTERPRISE:
        return 'border-purple-500 shadow-lg ring-1 ring-purple-500';
      default:
        return 'border-gray-200';
    }
  };

  const formatFeatureName = (feature: FeatureType): string => {
    const featureNames: Record<FeatureType, string> = {
      [FeatureType.UNLIMITED_BOOKINGS]: 'Unlimited bookings',
      [FeatureType.BOOKING_HISTORY_EXTENDED]: 'Extended booking history',
      [FeatureType.UNLIMITED_SERVICES]: 'Unlimited services',
      [FeatureType.SUB_ACCOUNTS]: 'Sub-accounts',
      [FeatureType.MULTIPLE_BUSINESSES]: 'Multiple businesses',
      [FeatureType.ADVANCED_AVAILABILITY]: 'Advanced availability',
      [FeatureType.IN_APP_NOTIFICATIONS]: 'In-app notifications',
      [FeatureType.PUSH_NOTIFICATIONS]: 'Push notifications',
      [FeatureType.BASIC_ANALYTICS]: 'Basic analytics',
      [FeatureType.ADVANCED_ANALYTICS]: 'Advanced analytics',
      [FeatureType.PAYMENT_PROCESSING]: 'Payment processing',
      [FeatureType.GOOGLE_CALENDAR_SYNC]: 'Google Calendar sync',
      [FeatureType.CUSTOM_BRANDING]: 'Custom branding',
      [FeatureType.API_ACCESS]: 'API access',
      [FeatureType.PRIORITY_SUPPORT]: 'Priority support',
      [FeatureType.PHONE_SUPPORT]: 'Phone support',
    };

    return featureNames[feature] || feature.replace(/_/g, ' ');
  };

  const isCurrentPlan = (planType: PlanType): boolean => {
    return currentSubscription?.plan.planType === planType;
  };

  const isUpgrade = (planType: PlanType): boolean => {
    if (!currentSubscription) return planType !== PlanType.FREE;

    const planOrder = [PlanType.FREE, PlanType.PROFESSIONAL, PlanType.ENTERPRISE];
    const currentIndex = planOrder.indexOf(currentSubscription.plan.planType);
    const targetIndex = planOrder.indexOf(planType);

    return targetIndex > currentIndex;
  };

  const isDowngrade = (planType: PlanType): boolean => {
    if (!currentSubscription) return false;

    const planOrder = [PlanType.FREE, PlanType.PROFESSIONAL, PlanType.ENTERPRISE];
    const currentIndex = planOrder.indexOf(currentSubscription.plan.planType);
    const targetIndex = planOrder.indexOf(planType);

    return targetIndex < currentIndex;
  };

  const getButtonText = (planType: PlanType): string => {
    if (isCurrentPlan(planType)) return 'Current Plan';
    if (isUpgrade(planType)) return 'Upgrade';
    if (isDowngrade(planType)) return 'Change Plan';
    return 'Get Started';
  };

  const getButtonVariant = (planType: PlanType) => {
    if (isCurrentPlan(planType)) return 'outline';
    if (planType === PlanType.PROFESSIONAL) return 'default';
    return 'outline';
  };

  const handlePlanSelect = async (plan: SubscriptionPlan) => {
    if (enableCheckout && plan.planType !== PlanType.FREE && !isCurrentPlan(plan.planType)) {
      try {
        setProcessingPlan(plan.planType);

        // Get the appropriate price ID
        const priceId = plan.stripePriceIdMonthly;
        if (!priceId) {
          toast.error('Subscription configuration error. Please contact support.');
          return;
        }

        // Check if this is a downgrade
        if (currentSubscription && isDowngrade(plan.planType)) {
          // Schedule downgrade at period end
          await subscriptionApi.scheduleDowngrade(plan.planType, priceId);
          toast.success(
            'Downgrade scheduled successfully. Your plan will change at the end of your current billing period.'
          );

          // Reload the page to show scheduled downgrade info
          window.location.reload();
        } else if (currentSubscription && isUpgrade(plan.planType)) {
          // Immediate upgrade
          await subscriptionApi.upgradeSubscription(plan.planType, priceId);
          toast.success('Plan upgraded successfully!');

          // Reload to show updated plan
          window.location.reload();
        } else {
          // New subscription - create checkout session
          const session = await stripeApi.createCheckoutSession({
            priceId: priceId,
            successUrl: `${window.location.origin}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${window.location.origin}/upgrade?canceled=true`,
            billingCycle: 'monthly',
            metadata: {
              planType: plan.planType,
            },
          });

          // Redirect to Stripe Checkout
          if (session.url) {
            window.location.href = session.url;
          } else {
            throw new Error('No checkout URL returned');
          }
        }
      } catch (error: any) {
        toast.error(error.message || 'Failed to process plan change');
        setProcessingPlan(null);
      }
    } else {
      // Use the callback for non-checkout flows
      onSelectPlan?.(plan.planType);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading plans...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center p-8">
        <p className="text-red-600 mb-4">Error loading plans: {error}</p>
        <Button variant="outline" onClick={fetchPlans}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-3 gap-6">
      {plans.map((plan) => (
        <Card
          key={plan.id}
          className={`relative ${getPlanColor(plan.planType)}`}
        >
          {plan.planType === PlanType.PROFESSIONAL && (
            <Badge className="absolute -top-2 left-1/2 transform -translate-x-1/2 bg-blue-500">
              Most Popular
            </Badge>
          )}

          <CardHeader className="text-center pb-4">
            <CardTitle className="flex items-center justify-center gap-2">
              {getPlanIcon(plan.planType)}
              {plan.name}
            </CardTitle>
            {plan.description && (
              <p className="text-sm text-gray-600 mt-2">{plan.description}</p>
            )}
          </CardHeader>

          <CardContent className="space-y-6">
            {/* Pricing */}
            <div className="text-center">
              <div className="text-3xl font-bold">
                {plan.priceMonthly === 0 ? (
                  'Free'
                ) : (
                  <>
                    <span>${plan.priceMonthly}</span>
                    <span className="text-lg font-normal text-gray-600">/month</span>
                  </>
                )}
              </div>
              {plan.priceYearly && plan.priceYearly > 0 && (
                <div className="text-sm text-gray-600 mt-1">
                  or ${plan.priceYearly}/year (save 17%)
                </div>
              )}
            </div>

            <Separator />

            {/* Limits */}
            <div>
              <h4 className="font-medium mb-3">Limits</h4>
              <ul className="space-y-2 text-sm">
                {plan.limits.map((limit) => (
                  <li key={limit.limitType} className="flex items-center justify-between">
                    <span className="text-gray-600">
                      {limit.limitType === 'bookings_per_month' && 'Bookings per month'}
                      {limit.limitType === 'services_total' && 'Total services'}
                      {limit.limitType === 'sub_accounts_total' && 'Sub-accounts'}
                      {limit.limitType === 'businesses_total' && 'Businesses'}
                      {limit.limitType === 'booking_history_days' && 'Booking history'}
                    </span>
                    <span className="font-medium">
                      {limit.limitValue === null ? (
                        <span className="text-green-600">Unlimited</span>
                      ) : (
                        <>
                          {limit.limitValue}
                          {limit.limitType === 'booking_history_days' && ' days'}
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <Separator />

            {/* Features */}
            <div>
              <h4 className="font-medium mb-3">Features</h4>
              <ul className="space-y-2">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                    <span>{formatFeatureName(feature)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* TODO markers for unimplemented features */}
            {plan.features.includes(FeatureType.PAYMENT_PROCESSING) && (
              <div className="text-xs text-orange-600 bg-orange-50 p-2 rounded">
                🚧 Payment processing coming soon
              </div>
            )}
            {plan.features.includes(FeatureType.GOOGLE_CALENDAR_SYNC) && (
              <div className="text-xs text-orange-600 bg-orange-50 p-2 rounded">
                🚧 Google Calendar sync coming soon
              </div>
            )}
            {plan.features.includes(FeatureType.CUSTOM_BRANDING) && (
              <div className="text-xs text-orange-600 bg-orange-50 p-2 rounded">
                🚧 Custom branding coming soon
              </div>
            )}

            <Button
              className="w-full"
              variant={getButtonVariant(plan.planType)}
              disabled={isCurrentPlan(plan.planType) || processingPlan === plan.planType}
              onClick={() => handlePlanSelect(plan)}
            >
              {processingPlan === plan.planType ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                getButtonText(plan.planType)
              )}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}