import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SubscriptionsService } from '../subscriptions.service';
import { REQUIRES_PLAN_KEY } from '../decorators';
import { PlanType } from '../enum';

const PLAN_HIERARCHY = {
  [PlanType.FREE]: 0,
  [PlanType.PROFESSIONAL]: 1,
  [PlanType.ENTERPRISE]: 2,
};

@Injectable()
export class PlanGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private subscriptionsService: SubscriptionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPlan = this.reflector.getAllAndOverride<PlanType>(
      REQUIRES_PLAN_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPlan) {
      return true; // No plan requirement
    }

    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId;

    if (!userId) {
      throw new ForbiddenException('User not authenticated');
    }

    const subscription =
      await this.subscriptionsService.getCurrentSubscription(userId);

    if (!subscription) {
      // Default to free plan for users without subscriptions
      const userPlanLevel = PLAN_HIERARCHY[PlanType.FREE];
      const requiredPlanLevel = PLAN_HIERARCHY[requiredPlan];

      if (requiredPlanLevel > userPlanLevel) {
        throw new ForbiddenException(
          `This feature requires at least a ${requiredPlan} subscription`,
        );
      }
      return true;
    }

    const userPlanLevel = PLAN_HIERARCHY[subscription.plan.planType];
    const requiredPlanLevel = PLAN_HIERARCHY[requiredPlan];

    if (requiredPlanLevel > userPlanLevel) {
      throw new ForbiddenException(
        `This feature requires at least a ${requiredPlan} subscription. Current plan: ${subscription.plan.planType}`,
      );
    }

    return true;
  }
}
