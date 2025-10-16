import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SubscriptionsService } from '../subscriptions.service';
import { CHECK_LIMIT_KEY, LimitCheckConfig } from '../decorators';

@Injectable()
export class LimitGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private subscriptionsService: SubscriptionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const limitConfig = this.reflector.getAllAndOverride<LimitCheckConfig>(
      CHECK_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!limitConfig) {
      return true; // No limit check required
    }

    const request = context.switchToHttp().getRequest();
    const userId = request.user?.userId;

    if (!userId) {
      throw new ForbiddenException('User not authenticated');
    }

    // Extract business ID if specified
    let businessId: string | undefined;
    if (limitConfig.businessIdParam) {
      businessId =
        request.params[limitConfig.businessIdParam] ||
        request.body[limitConfig.businessIdParam] ||
        request.query[limitConfig.businessIdParam];
    }

    const limitCheck = await this.subscriptionsService.checkLimit(
      userId,
      limitConfig.limitType,
      businessId,
    );

    if (!limitCheck.allowed) {
      throw new ForbiddenException(
        limitCheck.message || 'Subscription limit exceeded',
      );
    }

    // Store the limit config in request for post-processing
    if (limitConfig.incrementOnSuccess) {
      request.limitConfig = limitConfig;
      request.limitBusinessId = businessId;
    }

    return true;
  }
}
