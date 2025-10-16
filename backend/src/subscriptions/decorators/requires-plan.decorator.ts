import { SetMetadata } from '@nestjs/common';
import { PlanType } from '../enum';

export const REQUIRES_PLAN_KEY = 'requiresPlan';
export const RequiresPlan = (minPlan: PlanType) =>
  SetMetadata(REQUIRES_PLAN_KEY, minPlan);
