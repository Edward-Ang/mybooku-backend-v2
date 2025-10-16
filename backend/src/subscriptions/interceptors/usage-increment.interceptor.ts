import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { SubscriptionsService } from '../subscriptions.service';

@Injectable()
export class UsageIncrementInterceptor implements NestInterceptor {
  constructor(private subscriptionsService: SubscriptionsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();

    return next.handle().pipe(
      tap(async () => {
        // Only increment if the operation was successful and increment is configured
        if (request.limitConfig?.incrementOnSuccess) {
          const userId = request.user?.userId;
          if (userId) {
            try {
              await this.subscriptionsService.incrementUsage(
                userId,
                request.limitConfig.limitType,
                request.limitBusinessId,
                1,
              );
            } catch (error) {
              // Log the error but don't fail the request
              console.error('Failed to increment usage:', error);
            }
          }
        }
      }),
    );
  }
}
