import { PlanType, FeatureType, LimitType, SubscriptionStatus } from '../enum';

export interface ISubscriptionPlan {
  id: string;
  planType: PlanType;
  name: string;
  description?: string;
  priceMonthly: number;
  priceYearly?: number;
  features: FeatureType[];
  limits: IPlanLimit[];
}

export interface IPlanLimit {
  limitType: LimitType;
  limitValue: number | null; // null means unlimited
}

export interface IUserSubscription {
  id: string;
  userId: string;
  planId: string;
  status: SubscriptionStatus;
  billingCycle: 'monthly' | 'yearly';
  startedAt: Date;
  expiresAt?: Date;
  cancelledAt?: Date;
  plan: ISubscriptionPlan;
}

export interface IUsage {
  limitType: LimitType;
  currentUsage: number;
  limitValue: number | null;
  isLimitReached: boolean;
  periodStart: Date;
  periodEnd: Date;
}

export interface ILimitCheckResult {
  allowed: boolean;
  currentUsage: number;
  limitValue: number | null;
  message?: string;
}
