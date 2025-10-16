"use client";

import { Badge } from "@/components/ui/badge";
import { Crown, Star, Zap } from "lucide-react";
import { useSubscription } from "@/contexts/subscription-context";
import { Skeleton } from "@/components/ui/skeleton";

interface PlanBadgeProps {
  variant?: "default" | "compact" | "minimal";
  className?: string;
}

export function PlanBadge({ variant = "default", className }: PlanBadgeProps) {
  const { subscription, loading } = useSubscription();

  if (loading) {
    return <Skeleton className={`h-6 w-16 ${className || ""}`} />;
  }

  if (!subscription) {
    return null;
  }

  const plan = subscription.plan;

  const getPlanConfig = () => {
    switch (plan.planType) {
      case 'free':
        return {
          label: 'Free',
          icon: Zap,
          variant: 'secondary' as const,
          color: 'text-gray-600',
        };
      case 'professional':
        return {
          label: 'Pro',
          icon: Star,
          variant: 'default' as const,
          color: 'text-blue-600',
        };
      case 'enterprise':
        return {
          label: 'Enterprise',
          icon: Crown,
          variant: 'default' as const,
          color: 'text-purple-600',
        };
      default:
        return {
          label: plan.name,
          icon: Zap,
          variant: 'secondary' as const,
          color: 'text-gray-600',
        };
    }
  };

  const config = getPlanConfig();
  const Icon = config.icon;

  if (variant === "minimal") {
    return (
      <span className={`text-xs font-medium ${config.color} ${className || ""}`}>
        {config.label}
      </span>
    );
  }

  if (variant === "compact") {
    return (
      <Badge
        variant={config.variant}
        className={`text-xs flex items-center gap-1 ${className || ""}`}
      >
        <Icon className="h-3 w-3" />
        {config.label}
      </Badge>
    );
  }

  return (
    <Badge
      variant={config.variant}
      className={`flex items-center gap-1.5 ${className || ""}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {config.label} Plan
    </Badge>
  );
}

// Export individual plan badge components for specific use cases
export function FreePlanBadge({ className }: { className?: string }) {
  return (
    <Badge variant="secondary" className={`flex items-center gap-1.5 ${className || ""}`}>
      <Zap className="h-3.5 w-3.5" />
      Free Plan
    </Badge>
  );
}

export function ProPlanBadge({ className }: { className?: string }) {
  return (
    <Badge variant="default" className={`flex items-center gap-1.5 ${className || ""}`}>
      <Star className="h-3.5 w-3.5" />
      Pro Plan
    </Badge>
  );
}

export function EnterprisePlanBadge({ className }: { className?: string }) {
  return (
    <Badge variant="default" className={`flex items-center gap-1.5 ${className || ""}`}>
      <Crown className="h-3.5 w-3.5" />
      Enterprise Plan
    </Badge>
  );
}