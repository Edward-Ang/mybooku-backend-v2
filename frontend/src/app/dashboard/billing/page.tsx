"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRouter } from "next/navigation";
import { useSubscription } from "@/contexts/subscription-context";
import { BillingSubscriptionStatus } from "@/components/subscription/billing-subscription-status";
import { BillingHistory } from "@/components/subscription/billing-history";
import { PaymentMethods } from "@/components/subscription/payment-methods";
import { PaymentFailureBanner } from "@/components/subscription/payment-failure-banner";
import { subscriptionApi } from "@/lib/subscription-api";
import { toast } from "sonner";
import { PlanType } from "@/types/subscription";
import { AlertCircle, Loader2, Calendar, X } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export default function BillingPage() {
  const router = useRouter();
  const { subscription, refetch } = useSubscription();
  const [isProcessing, setIsProcessing] = useState(false);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [targetPlan, setTargetPlan] = useState<any>(null);

  // Fetch target plan if there's a scheduled downgrade
  useEffect(() => {
    const fetchTargetPlan = async () => {
      if (subscription?.scheduledDowngradePlanId) {
        try {
          const plans = await subscriptionApi.getAllPlans();
          const plan = plans.find(p => p.id === subscription.scheduledDowngradePlanId);
          setTargetPlan(plan);
        } catch (error) {
          console.error('Failed to fetch target plan:', error);
        }
      } else {
        setTargetPlan(null);
      }
    };

    fetchTargetPlan();
  }, [subscription?.scheduledDowngradePlanId]);

  const handleCancelSubscription = async () => {
    if (!subscription || isProcessing) return;

    try {
      setIsProcessing(true);
      await subscriptionApi.cancelSubscription();
      toast.success("Subscription will be cancelled at the end of your billing period");
      await refetch();
      setShowCancelDialog(false);
    } catch (error: any) {
      toast.error(error.message || "Failed to cancel subscription");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReactivateSubscription = async () => {
    if (!subscription || isProcessing) return;

    try {
      setIsProcessing(true);
      await subscriptionApi.cancelScheduledDowngrade();
      toast.success("Subscription reactivated successfully");
      await refetch();
    } catch (error: any) {
      toast.error(error.message || "Failed to reactivate subscription");
    } finally {
      setIsProcessing(false);
    }
  };


  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const isPaidPlan = subscription?.plan.planType !== PlanType.FREE;
  const hasScheduledDowngrade = !!subscription?.scheduledDowngradePlanId;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Billing & Subscription</h1>
          <p className="text-muted-foreground">
            Manage your subscription, billing, and payment methods
          </p>
        </div>
      </div>

      {/* Payment Failure Banner */}
      {subscription && subscription.status === 'past_due' && (
        <PaymentFailureBanner subscription={subscription} />
      )}

      {/* Scheduled Downgrade Alert - Top Section */}
      {hasScheduledDowngrade && subscription?.scheduledDowngradeAt && (
        <Alert className="border-amber-500 bg-amber-50 dark:border-amber-400 dark:bg-amber-950/30">
          <Calendar className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertDescription className="text-sm text-amber-800 dark:text-amber-200">
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-amber-900 dark:text-amber-100">
                    Plan change scheduled for {formatDate(new Date(subscription.scheduledDowngradeAt))}
                  </span>
                </div>
                <p className="text-xs text-amber-800 dark:text-amber-200">
                  {targetPlan ? (
                    <>Your plan will change to {targetPlan.name} at the end of your billing period.</>
                  ) : (
                    <>Your subscription will be cancelled and downgraded to the Free plan on this date.</>
                  )}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={handleReactivateSubscription}
                disabled={isProcessing}
                className="border-amber-600 bg-amber-100 text-amber-900 hover:bg-amber-200 dark:border-amber-500 dark:bg-amber-900 dark:text-amber-100 dark:hover:bg-amber-800 shrink-0"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin mr-2" />
                    Cancelling...
                  </>
                ) : (
                  <>
                    Keep My Plan
                  </>
                )}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Main Content */}
      <div className="space-y-8">
        {/* First Row: Plan Information and Payment Methods */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Plan Information with Change Plan button at bottom */}
          <BillingSubscriptionStatus
            onUpgrade={() => router.push("/upgrade")}
            className="h-full"
          />

          {/* Payment Methods */}
          <PaymentMethods className="h-full" />
        </div>

        {/* Second Row: Billing History */}
        <div className="space-y-4">
          <BillingHistory />
        </div>

        {/* Third Row: Cancel Plan */}
        {isPaidPlan && !hasScheduledDowngrade && (
          <div className="space-y-4">
            <Card>
              <CardContent>
                <div className="flex items-center justify-between gap-6">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold">Cancel Subscription</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Cancel your current subscription. You will continue to have access until the end of your billing period.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                    onClick={() => setShowCancelDialog(true)}
                  >
                    Cancel
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      {/* Cancel Subscription Dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              Cancel Subscription
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to cancel your subscription?
            </DialogDescription>
            <div className="space-y-3 pt-4">
              <p className="text-sm text-muted-foreground">
                Here's what will happen:
              </p>
              <ul className="list-disc list-inside space-y-2 text-sm text-muted-foreground">
                <li>Your subscription will remain active until the end of your current billing period</li>
                <li>After that, your plan will automatically downgrade to the Free plan</li>
                <li>Resources exceeding Free plan limits will be deactivated</li>
                <li>You can reactivate anytime by upgrading to a paid plan</li>
              </ul>
              {subscription?.expiresAt && (
                <p className="text-sm font-medium pt-2 text-muted-foreground">
                  Your current plan remains active until:{" "}
                  <span className="text-foreground">
                    {new Date(subscription.expiresAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                </p>
              )}
            </div>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowCancelDialog(false)}
              disabled={isProcessing}
            >
              Keep My Plan
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelSubscription}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Cancelling...
                </>
              ) : (
                'Cancel Subscription'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}