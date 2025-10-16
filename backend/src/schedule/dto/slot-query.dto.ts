import {
  IsDateString,
  IsOptional,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  IsBoolean,
  IsString,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { IsValidTimeZone } from '../../common/decorators/timezone-validation.decorator';

@ValidatorConstraint({ name: 'isValidBookingDate', async: false })
export class IsValidBookingDateConstraint
  implements ValidatorConstraintInterface
{
  validate(dateString: string) {
    const date = new Date(dateString);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Check if date is valid
    if (isNaN(date.getTime())) {
      return false;
    }

    // Check if date is not in the past (allow any future date from today onwards)
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    return dateOnly >= today;
  }

  defaultMessage() {
    const today = new Date();
    return `Date must be today (${today.toISOString().split('T')[0]}) or any future date`;
  }
}

export class SlotQueryDto {
  @IsDateString()
  @Validate(IsValidBookingDateConstraint)
  startDate: string;

  @IsDateString()
  @IsOptional()
  @Validate(IsValidBookingDateConstraint)
  endDate?: string;

  @IsOptional()
  @IsBoolean()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  filterPastSlots?: boolean;

  @IsOptional()
  @IsString()
  @IsValidTimeZone()
  userTimeZone?: string;
}
