import { Expose, Type } from 'class-transformer';
import { PlanType, SubscriptionStatus, FeatureType } from '../enum';

export class PlanLimitResponseDto {
  @Expose()
  limitType: string;

  @Expose()
  limitValue: number | null;
}

export class SubscriptionPlanResponseDto {
  @Expose()
  id: string;

  @Expose()
  planType: PlanType;

  @Expose()
  name: string;

  @Expose()
  description?: string;

  @Expose()
  priceMonthly: number;

  @Expose()
  priceYearly?: number;

  @Expose()
  features: FeatureType[];

  @Expose()
  @Type(() => PlanLimitResponseDto)
  limits: PlanLimitResponseDto[];
}

export class SubscriptionResponseDto {
  @Expose()
  id: string;

  @Expose()
  userId: string;

  @Expose()
  status: SubscriptionStatus;

  @Expose()
  billingCycle: 'monthly' | 'yearly';

  @Expose()
  startedAt: Date;

  @Expose()
  expiresAt?: Date;

  @Expose()
  cancelledAt?: Date;

  @Expose()
  @Type(() => SubscriptionPlanResponseDto)
  plan: SubscriptionPlanResponseDto;
}
