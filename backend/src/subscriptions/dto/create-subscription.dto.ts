import { IsEnum, IsUUID, IsOptional, IsDateString, IsString } from 'class-validator';
import { PlanType } from '../enum';

export class CreateSubscriptionDto {
  @IsUUID()
  userId: string;

  @IsEnum(PlanType)
  planType: PlanType;

  @IsOptional()
  @IsEnum(['monthly', 'yearly'])
  billingCycle?: 'monthly' | 'yearly' = 'monthly';

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsString()
  stripeSubscriptionId?: string;
}
