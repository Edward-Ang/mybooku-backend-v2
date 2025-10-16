'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BarChart3, TrendingUp, TrendingDown, Users, Calendar, Briefcase, Loader2, RefreshCw } from 'lucide-react';
import { useSubscription } from '@/contexts/subscription-context';
import { LimitType } from '@/types/subscription';

interface UsageMetric {
  limitType: LimitType;
  name: string;
  currentUsage: number;
  limit: number | null;
  percentage: number;
  trend: 'up' | 'down' | 'stable';
  trendPercentage: number;
  icon: React.ComponentType<{ className?: string }>;
}

interface UsageAnalyticsProps {
  className?: string;
}

export function UsageAnalytics({ className }: UsageAnalyticsProps) {
  const { subscription, usage, loading } = useSubscription();
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [metrics, setMetrics] = useState<UsageMetric[]>([]);

  useEffect(() => {
    if (!loading && usage) {
      processUsageData();
    }
  }, [loading, usage]);

  const processUsageData = async () => {
    setAnalyticsLoading(true);

    try {
      // Simulate processing time
      await new Promise(resolve => setTimeout(resolve, 1000));

      const processedMetrics: UsageMetric[] = usage.map(usageItem => {
        const percentage = usageItem.limitValue
          ? Math.min((usageItem.currentUsage / usageItem.limitValue) * 100, 100)
          : 0;

        // Generate mock trend data
        const trendPercentage = Math.floor(Math.random() * 20) - 10; // -10% to +10%
        const trend: 'up' | 'down' | 'stable' =
          trendPercentage > 5 ? 'up' :
          trendPercentage < -5 ? 'down' :
          'stable';

        return {
          limitType: usageItem.limitType,
          name: formatLimitType(usageItem.limitType),
          currentUsage: usageItem.currentUsage,
          limit: usageItem.limitValue,
          percentage,
          trend,
          trendPercentage: Math.abs(trendPercentage),
          icon: getLimitTypeIcon(usageItem.limitType)
        };
      });

      setMetrics(processedMetrics);
    } catch (error) {
      console.error('Error processing usage data:', error);
    } finally {
      setAnalyticsLoading(false);
    }
  };

  const formatLimitType = (limitType: LimitType): string => {
    const names = {
      [LimitType.BOOKINGS_PER_MONTH]: 'Monthly Bookings',
      [LimitType.SERVICES_TOTAL]: 'Services',
      [LimitType.SUB_ACCOUNTS_TOTAL]: 'Sub-accounts',
      [LimitType.BUSINESSES_TOTAL]: 'Business Accounts',
      [LimitType.BOOKING_HISTORY_DAYS]: 'History Retention'
    };
    return names[limitType] || limitType.replace(/_/g, ' ');
  };

  const getLimitTypeIcon = (limitType: LimitType) => {
    const icons = {
      [LimitType.BOOKINGS_PER_MONTH]: Calendar,
      [LimitType.SERVICES_TOTAL]: Briefcase,
      [LimitType.SUB_ACCOUNTS_TOTAL]: Users,
      [LimitType.BUSINESSES_TOTAL]: Briefcase,
      [LimitType.BOOKING_HISTORY_DAYS]: Calendar
    };
    return icons[limitType] || BarChart3;
  };

  const getTrendIcon = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up':
        return <TrendingUp className="h-4 w-4 text-green-600" />;
      case 'down':
        return <TrendingDown className="h-4 w-4 text-red-600" />;
      default:
        return <div className="h-4 w-4" />; // No icon for stable
    }
  };

  const getTrendColor = (trend: 'up' | 'down' | 'stable') => {
    switch (trend) {
      case 'up':
        return 'text-green-600';
      case 'down':
        return 'text-red-600';
      default:
        return 'text-muted-foreground';
    }
  };

  const getUsageColor = (percentage: number): string => {
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 75) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  if (loading || analyticsLoading) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center justify-center p-8">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          <span>Loading analytics...</span>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5" />
            Usage Analytics
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={processUsageData}
            disabled={analyticsLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${analyticsLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="overview" className="space-y-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {metrics.map((metric) => {
                const Icon = metric.icon;
                const isUnlimited = metric.limit === null;

                return (
                  <Card key={metric.limitType} className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium text-sm">{metric.name}</span>
                      </div>
                      {getTrendIcon(metric.trend)}
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-2xl font-bold">{metric.currentUsage.toLocaleString()}</span>
                        {!isUnlimited && (
                          <span className="text-sm text-muted-foreground">
                            of {metric.limit?.toLocaleString()}
                          </span>
                        )}
                      </div>

                      {isUnlimited ? (
                        <Badge variant="outline" className="text-green-600">
                          Unlimited
                        </Badge>
                      ) : (
                        <>
                          <Progress
                            value={metric.percentage}
                            className="h-2"
                          />
                          <div className="flex justify-between text-xs">
                            <span className={getTrendColor(metric.trend)}>
                              {metric.trend === 'stable' ? 'No change' :
                               `${metric.trend === 'up' ? '+' : '-'}${metric.trendPercentage}% from last month`}
                            </span>
                            <span className="text-muted-foreground">
                              {metric.percentage.toFixed(1)}% used
                            </span>
                          </div>
                        </>
                      )}

                      {metric.percentage >= 75 && !isUnlimited && (
                        <div className="mt-2 p-2 bg-yellow-50 dark:bg-yellow-900/10 rounded text-xs text-yellow-700 dark:text-yellow-400">
                          {metric.percentage >= 90 ? 'Limit almost reached' : 'Approaching limit'}
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>

            {subscription && (
              <Card className="p-4 bg-muted/30">
                <div className="flex items-start gap-3">
                  <BarChart3 className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <h4 className="font-medium mb-1">Usage Summary</h4>
                    <p className="text-sm text-muted-foreground mb-2">
                      You're currently on the {subscription.plan.name} plan.
                    </p>
                    <div className="text-xs text-muted-foreground">
                      Usage data updates every 24 hours. Contact support for real-time usage tracking.
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="trends" className="space-y-4">
            <Card className="p-6 text-center">
              <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50 text-muted-foreground" />
              <h3 className="text-lg font-medium mb-2">Advanced Analytics Coming Soon</h3>
              <p className="text-muted-foreground mb-4">
                Detailed trend analysis, forecasting, and usage optimization recommendations will be available soon.
              </p>
              <Button variant="outline" disabled>
                Request Early Access
              </Button>
            </Card>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}