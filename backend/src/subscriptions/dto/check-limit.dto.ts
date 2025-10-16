import { IsEnum, IsUUID, IsOptional } from 'class-validator';
import { LimitType } from '../enum';

export class CheckLimitDto {
  @IsEnum(LimitType)
  limitType: LimitType;

  @IsOptional()
  @IsUUID()
  businessId?: string;
}
