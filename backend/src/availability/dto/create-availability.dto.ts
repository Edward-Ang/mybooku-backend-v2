import {
  IsNotEmpty,
  IsNumber,
  IsString,
  Min,
  Max,
  Matches,
  IsBoolean,
  ValidateIf,
  IsOptional,
  IsArray,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsValidTimeRange } from './validators/time-range.validator';
import { AvailabilityPeriodDto } from './availability-period.dto';

export class CreateAvailabilityDto {
  @IsNotEmpty()
  @IsNumber()
  @Min(0)
  @Max(6)
  dayOfWeek: number;

  @IsBoolean()
  isClosed: boolean;

  // Legacy fields - kept for backward compatibility
  @ValidateIf((o) => !o.isClosed && !o.periods)
  @IsOptional()
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'openTime must be in HH:MM format (24-hour)',
  })
  @IsValidTimeRange()
  openTime?: string;

  @ValidateIf((o) => !o.isClosed && !o.periods)
  @IsOptional()
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'closeTime must be in HH:MM format (24-hour)',
  })
  closeTime?: string;

  // New field for multiple periods
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AvailabilityPeriodDto)
  periods?: AvailabilityPeriodDto[];
}
