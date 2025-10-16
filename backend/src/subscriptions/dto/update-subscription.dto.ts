import { IsEnum, IsOptional, IsDateString } from 'class-validator';
import { SubscriptionStatus, PlanType } from '../enum';

export class UpdateSubscriptionDto {
  @IsOptional()
  @IsEnum(PlanType)
  planType?: PlanType;

  @IsOptional()
  @IsEnum(SubscriptionStatus)
  status?: SubscriptionStatus;

  @IsOptional()
  @IsEnum(['monthly', 'yearly'])
  billingCycle?: 'monthly' | 'yearly';

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsDateString()
  cancelledAt?: string;
}
