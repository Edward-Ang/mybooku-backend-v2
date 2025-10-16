'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Crown, TrendingUp } from 'lucide-react';
import { PlanType, LimitType } from '@/types/subscription';

interface LimitProgressProps {
  limitType: LimitType;
  currentCount: number;
  limit: number | null;
  planType: PlanType;
  className?: string;
}

const getLimitTypeInfo = (limitType: LimitType) => {
  switch (limitType) {
    case LimitType.BUSINESSES_TOTAL:
      return { label: 'Businesses', icon: '🏢' };
    case LimitType.SERVICES_TOTAL:
      return { label: 'Services', icon: '⚙️' };
    case LimitType.SUB_ACCOUNTS_TOTAL:
      return { label: 'Sub-accounts', icon: '👥' };
    case LimitType.BOOKINGS_PER_MONTH:
      return { label: 'Monthly Bookings', icon: '📅' };
    case LimitType.BOOKING_HISTORY_DAYS:
      return { label: 'History Days', icon: '📊' };
    default:
      return { label: 'Items', icon: '📋' };
  }
};

const getProgressColor = (percentage: number) => {
  if (percentage >= 90) return 'bg-red-500';
  if (percentage >= 75) return 'bg-yellow-500';
  return 'bg-green-500';
};

const getProgressVariant = (percentage: number) => {
  if (percentage >= 90) return 'destructive' as const;
  if (percentage >= 75) return 'warning' as const;
  return 'default' as const;
};

export function LimitProgress({
  limitType,
  currentCount,
  limit,
  planType,
  className
}: LimitProgressProps) {
  const { label, icon } = getLimitTypeInfo(limitType);
  const isUnlimited = limit === null;
  const percentage = isUnlimited ? 0 : Math.min((currentCount / limit) * 100, 100);
  const isNearLimit = percentage >= 80;

  const handleUpgrade = () => {
    const targetPlan = planType === PlanType.FREE ? PlanType.PROFESSIONAL : PlanType.ENTERPRISE;
    window.location.href = `/subscription/upgrade?plan=${targetPlan}&from=${planType}`;
  };

  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <span className="text-lg">{icon}</span>
          {label}
        </CardTitle>
        <Badge variant="outline" className="text-xs">
          {planType.charAt(0).toUpperCase() + planType.slice(1)}
        </Badge>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="text-2xl font-bold">{currentCount}</span>
            <span className="text-sm text-muted-foreground">
              {isUnlimited ? 'unlimited' : `of ${limit}`}
            </span>
          </div>

          {!isUnlimited && (
            <div className="space-y-2">
              <Progress
                value={percentage}
                className="w-full"
                // Apply color styling based on percentage
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>{percentage.toFixed(1)}% used</span>
                {isNearLimit && (
                  <span className="text-red-500 font-medium">
                    Near limit
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Show upgrade suggestion when approaching limits or on free plan */}
          {((isNearLimit && !isUnlimited) || planType === PlanType.FREE) && (
            <div className="mt-3 p-3 bg-accent/50 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="text-sm font-medium">
                    {isNearLimit ? 'Running low on capacity' : 'Need more capacity?'}
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleUpgrade}
                  className="text-xs"
                >
                  <Crown className="h-3 w-3 mr-1" />
                  Upgrade
                </Button>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {planType === PlanType.FREE
                  ? 'Upgrade to Professional for more limits'
                  : 'Upgrade to Enterprise for unlimited capacity'
                }
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}