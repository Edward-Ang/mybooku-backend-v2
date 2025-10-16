import { SetMetadata } from '@nestjs/common';
import { LimitType } from '../enum';

export interface LimitCheckConfig {
  limitType: LimitType;
  businessIdParam?: string; // Parameter name to extract business ID from
  incrementOnSuccess?: boolean; // Whether to increment usage after successful operation
}

export const CHECK_LIMIT_KEY = 'checkLimit';
export const CheckLimit = (config: LimitCheckConfig) =>
  SetMetadata(CHECK_LIMIT_KEY, config);
