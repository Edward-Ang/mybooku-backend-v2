'use client';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertTriangle, Crown } from 'lucide-react';
import { PlanType, LimitType } from '@/types/subscription';

interface LimitAlertProps {
  limitType: LimitType;
  currentCount: number;
  limit: number | null;
  planType: PlanType;
  message: string;
  className?: string;
}

const getLimitTypeLabel = (limitType: LimitType): string => {
  switch (limitType) {
    case LimitType.BUSINESSES_TOTAL:
      return 'businesses';
    case LimitType.SERVICES_TOTAL:
      return 'services';
    case LimitType.SUB_ACCOUNTS_TOTAL:
      return 'sub-accounts';
    case LimitType.BOOKINGS_PER_MONTH:
      return 'monthly bookings';
    case LimitType.BOOKING_HISTORY_DAYS:
      return 'booking history days';
    default:
      return 'items';
  }
};

const getUpgradeOptions = (currentPlan: PlanType) => {
  switch (currentPlan) {
    case PlanType.FREE:
      return [
        {
          plan: PlanType.PROFESSIONAL,
          name: 'Professional',
          price: '$19/month',
          features: ['5 businesses', '50 services per business', '10 sub-accounts per business', 'Priority support']
        },
        {
          plan: PlanType.ENTERPRISE,
          name: 'Enterprise',
          price: '$49/month',
          features: ['Unlimited businesses', 'Unlimited services', 'Unlimited sub-accounts', '24/7 support']
        }
      ];
    case PlanType.PROFESSIONAL:
      return [
        {
          plan: PlanType.ENTERPRISE,
          name: 'Enterprise',
          price: '$49/month',
          features: ['Unlimited businesses', 'Unlimited services', 'Unlimited sub-accounts', '24/7 support']
        }
      ];
    default:
      return [];
  }
};

export function LimitAlert({
  limitType,
  currentCount,
  limit,
  planType,
  message,
  className
}: LimitAlertProps) {
  const limitLabel = getLimitTypeLabel(limitType);
  const upgradeOptions = getUpgradeOptions(planType);

  const handleUpgrade = () => {
    // Navigate directly to upgrade page
    window.location.href = `/upgrade`;
  };

  return (
    <>
      <Alert variant="destructive" className={className}>
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Limit Reached</AlertTitle>
        <AlertDescription className="mt-2">
          <div className="space-y-2">
            <p>{message}</p>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{planType.charAt(0).toUpperCase() + planType.slice(1)} Plan</Badge>
              </div>
              {upgradeOptions.length > 0 && (
                <Button variant="outline" size="sm" className="ml-2" onClick={handleUpgrade}>
                  <Crown className="h-4 w-4 mr-2" />
                  Upgrade Plan
                </Button>
              )}
            </div>
          </div>
        </AlertDescription>
      </Alert>
    </>
  );
}