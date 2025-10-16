"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { PlanType } from "@/types/subscription";
import { useSubscription } from "@/contexts/subscription-context";
import { subscriptionApi } from "@/lib/subscription-api";
import { toast } from "sonner";

interface Plan {
  id: string;
  type: PlanType;
  name: string;
  subtitle: string;
  description: string;
  priceMonthly: number;
  popular?: boolean;
  features: string[];
  inheritedFeatures?: string;
}

export default function UpgradePage() {
  const router = useRouter();
  const { subscription, refetch } = useSubscription();
  const [isProcessing, setIsProcessing] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState(true);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        setIsLoadingPlans(true);
        const formattedPlans = await subscriptionApi.getFormattedPlans();
        setPlans(formattedPlans);
      } catch (error) {
        console.error('Failed to fetch plans:', error);
        toast.error('Failed to load pricing plans');
      } finally {
        setIsLoadingPlans(false);
      }
    };

    fetchPlans();
  }, []);

  const handleBack = () => {
    router.back();
  };

  const getPlanHierarchy = (planType: PlanType): number => {
    const hierarchy = {
      [PlanType.FREE]: 0,
      [PlanType.PROFESSIONAL]: 1,
      [PlanType.ENTERPRISE]: 2,
    };
    return hierarchy[planType] || 0;
  };

  const isDowngrade = (fromPlan: PlanType, toPlan: PlanType): boolean => {
    return getPlanHierarchy(fromPlan) > getPlanHierarchy(toPlan);
  };

  const handlePlanAction = async (planType: PlanType) => {
    if (isProcessing) return;

    const currentPlan = getCurrentPlan();
    const isDowngrading = isDowngrade(currentPlan, planType);

    // Free plan - no payment needed
    if (planType === PlanType.FREE) {
      try {
        setIsProcessing(true);

        if (!subscription) {
          await subscriptionApi.createSubscription({ planType });
          toast.success(`Successfully subscribed to Free plan!`);
          await refetch();
          setTimeout(() => router.push("/dashboard"), 2000);
        } else {
          // Cancel subscription (schedule downgrade to free)
          await subscriptionApi.cancelSubscription();
          toast.success(`Subscription will be cancelled at the end of your billing period`);
          await refetch();
          setTimeout(() => router.push("/dashboard/billing"), 1500);
        }
      } catch (error: any) {
        toast.error(error.message || `Failed to update subscription`);
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    // Handle downgrade to paid plan (e.g., Enterprise to Pro)
    if (isDowngrading && currentPlan !== PlanType.FREE) {
      try {
        setIsProcessing(true);

        // Get the full plan data with Stripe price IDs
        const fullPlans = await subscriptionApi.getAllPlans();
        const fullPlan = fullPlans.find(p => p.planType === planType);

        if (!fullPlan || !fullPlan.stripePriceIdMonthly) {
          toast.error(`Payment configuration error. Please contact support.`);
          setIsProcessing(false);
          return;
        }

        // Schedule downgrade at end of billing period
        await subscriptionApi.scheduleDowngrade(planType, fullPlan.stripePriceIdMonthly);
        toast.success(`Your plan will be downgraded at the end of your billing period`);
        await refetch();
        setTimeout(() => router.push("/dashboard/billing"), 1500);
      } catch (error: any) {
        console.error('Downgrade error:', error);
        toast.error(error.message || 'Failed to schedule downgrade');
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    // Upgrade to paid plan - use existing subscription with proration
    try {
      setIsProcessing(true);

      // Check if user has an existing subscription
      if (!subscription || !subscription.stripeSubscriptionId) {
        // No existing subscription - need to create one via checkout
        const fullPlans = await subscriptionApi.getAllPlans();
        const fullPlan = fullPlans.find(p => p.planType === planType);

        if (!fullPlan || !fullPlan.stripePriceIdMonthly) {
          toast.error(`Payment configuration error. Please contact support.`);
          setIsProcessing(false);
          return;
        }

        // Create checkout session for new subscription
        const { stripeApi } = await import('@/lib/subscription-api');
        const session = await stripeApi.createCheckoutSession({
          priceId: fullPlan.stripePriceIdMonthly,
          successUrl: `${window.location.origin}/upgrade/success?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${window.location.origin}/upgrade?canceled=true`,
          billingCycle: 'monthly',
          metadata: {
            planType: fullPlan.planType,
          },
        });

        // Redirect to Stripe Checkout
        if (session.url) {
          window.location.href = session.url;
        } else {
          throw new Error('No checkout URL returned from Stripe');
        }
        return;
      }

      // User has existing subscription - upgrade with proration
      const fullPlans = await subscriptionApi.getAllPlans();
      const fullPlan = fullPlans.find(p => p.planType === planType);

      if (!fullPlan || !fullPlan.stripePriceIdMonthly) {
        toast.error(`Payment configuration error. Please contact support.`);
        setIsProcessing(false);
        return;
      }

      // Upgrade existing subscription (Stripe will show prorated amount)
      await subscriptionApi.upgradeSubscription(planType, fullPlan.stripePriceIdMonthly);
      toast.success(`Successfully upgraded to ${fullPlan.name}!`);
      await refetch();
      setTimeout(() => router.push("/dashboard/billing"), 1500);
    } catch (error: any) {
      console.error('Upgrade error:', error);
      toast.error(error.message || 'Failed to upgrade subscription');
      setIsProcessing(false);
    }
  };

  const getCurrentPlan = (): PlanType => {
    return subscription?.plan.planType || PlanType.FREE;
  };

  const formatPrice = (price: number): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
    }).format(price);
  };

  const getActionButton = (plan: Plan) => {
    const currentPlan = getCurrentPlan();
    const isCurrentPlan = plan.type === currentPlan;

    if (isCurrentPlan) {
      return (
        <Button disabled className="w-full">
          Current Plan
        </Button>
      );
    }

    if (plan.type === PlanType.FREE) {
      return (
        <Button
          variant="outline"
          className="w-full"
          onClick={() => handlePlanAction(plan.type)}
          disabled={isProcessing}
        >
          Downgrade to {plan.name}
        </Button>
      );
    }

    return (
      <Button
        className="w-full"
        onClick={() => handlePlanAction(plan.type)}
        disabled={isProcessing}
      >
        {isProcessing ? "Processing..." :
         `${currentPlan === PlanType.FREE ? "Upgrade" : "Switch"} to ${plan.name}`}
      </Button>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background to-muted/20">
      <div className="container mx-auto px-4 py-8">
        {/* Header with back button */}
        <div className="mb-18">
          <Button
            variant="ghost"
            onClick={handleBack}
            className="mb-4 gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>

          <div className="text-center max-w-2xl mx-auto">
            <h1 className="text-4xl font-bold mb-4">Upgrade Your Plan</h1>
            <p className="text-xl text-muted-foreground mb-8">
              Choose the perfect plan to scale your booking management business
            </p>
          </div>
        </div>

        {/* Plans grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {isLoadingPlans ? (
            // Loading skeleton
            Array.from({ length: 3 }).map((_, index) => (
              <Card key={index} className="animate-pulse">
                <CardHeader className="text-center pb-4">
                  <div className="h-4 bg-gray-200 rounded mb-2"></div>
                  <div className="h-6 bg-gray-200 rounded mb-4"></div>
                  <div className="h-12 bg-gray-200 rounded"></div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="flex items-start gap-3">
                        <div className="h-4 w-4 bg-gray-200 rounded mt-0.5"></div>
                        <div className="h-4 bg-gray-200 rounded flex-1"></div>
                      </div>
                    ))}
                  </div>
                </CardContent>
                <CardFooter>
                  <div className="h-10 bg-gray-200 rounded w-full"></div>
                </CardFooter>
              </Card>
            ))
          ) : (
            plans.map((plan) => {
            const isCurrentPlan = plan.type === getCurrentPlan();

            return (
              <Card
                key={plan.id}
                className={`relative ${plan.popular ? "border-primary shadow-lg scale-105" : ""
                  } ${isCurrentPlan ? "ring-2 ring-primary ring-offset-2" : ""}`}
              >
                {plan.popular && (
                  <Badge className="absolute -top-3 left-1/2 transform -translate-x-1/2">
                    Most Popular
                  </Badge>
                )}
                {isCurrentPlan && (
                  <Badge variant="secondary" className="absolute -top-3 right-4">
                    Current Plan
                  </Badge>
                )}

                <CardHeader className="text-center pb-4">
                  <div className="mb-2">
                    <div className="text-sm text-muted-foreground">{plan.subtitle}</div>
                    <CardTitle className="text-2xl">{plan.name}</CardTitle>
                  </div>
                  <CardDescription className="text-sm">
                    {plan.description}
                  </CardDescription>

                  <div className="mt-4">
                    <div className="text-4xl font-bold">
                      {formatPrice(plan.priceMonthly)}
                      <span className="text-lg font-normal text-muted-foreground">
                        /month
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent>
                  <div className="space-y-3">
                    {plan.inheritedFeatures && (
                      <div className="text-sm font-medium text-muted-foreground mb-3">
                        {plan.inheritedFeatures}
                      </div>
                    )}
                    <ul className="space-y-2">
                      {plan.features.map((feature, index) => (
                        <li key={index} className="flex items-start gap-3">
                          <Check className="h-4 w-4 flex-shrink-0 text-green-600 mt-0.5" />
                          <span className="text-sm text-foreground">
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </CardContent>

                <CardFooter>
                  {getActionButton(plan)}
                </CardFooter>
              </Card>
            );
          })
          )}
        </div>

        {/* Additional info */}
        <div className="text-center mt-12 max-w-2xl mx-auto">
          <p className="text-sm text-muted-foreground">
            Cancel anytime with no hidden fees.
          </p>
        </div>
      </div>
    </div>
  );
}