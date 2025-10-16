import {
  IsOptional,
  IsDateString,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  IsPositive,
  IsInt,
  Min,
  Max,
  IsString,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { IsValidTimeZone } from '../../common/decorators/timezone-validation.decorator';

@ValidatorConstraint({ name: 'isValidDateRange', async: false })
export class IsValidDateRangeConstraint
  implements ValidatorConstraintInterface
{
  validate(endDate: string, args: ValidationArguments) {
    const startDate = (args.object as any).startDate;
    if (!startDate || !endDate) {
      return true; // Let individual date validation handle empty values
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    return end >= start;
  }

  defaultMessage(args: ValidationArguments) {
    return 'End date must be greater than or equal to start date';
  }
}

export class DateRangeQueryDto {
  @IsOptional()
  @IsDateString({}, { message: 'Start date must be a valid ISO date string' })
  @Transform(({ value }) => value?.trim())
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'End date must be a valid ISO date string' })
  @Transform(({ value }) => value?.trim())
  @Validate(IsValidDateRangeConstraint)
  endDate?: string;

  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsInt()
  @IsPositive()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Transform(({ value }) => parseInt(value))
  @IsInt()
  @IsPositive()
  @Min(1)
  @Max(200) // Prevent excessive page sizes
  limit?: number = 50;

  @IsOptional()
  @IsString()
  @IsValidTimeZone()
  userTimeZone?: string;

  @IsOptional()
  @IsString()
  userId?: string;
}
