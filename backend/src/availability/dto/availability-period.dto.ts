import {
  IsNotEmpty,
  IsString,
  Matches,
  IsBoolean,
  IsOptional,
  IsNumber,
  Min,
} from 'class-validator';

export class AvailabilityPeriodDto {
  @IsNotEmpty()
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'openTime must be in HH:MM format (24-hour)',
  })
  openTime: string;

  @IsNotEmpty()
  @IsString()
  @Matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/, {
    message: 'closeTime must be in HH:MM format (24-hour)',
  })
  closeTime: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  order?: number;
}
