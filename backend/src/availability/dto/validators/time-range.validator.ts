import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';

/**
 * Helper function to check if a time period spans midnight
 * Note: 00:00 (midnight) is allowed as a closing time - it represents end of day
 */
export function spansMidnight(openTime: string, closeTime: string): boolean {
  // If closeTime is 00:00 (midnight), it's allowed as end of day
  if (closeTime === '00:00' || closeTime === '0:00') {
    return false;
  }
  return openTime >= closeTime;
}

/**
 * Helper function to validate time format
 */
export function isValidTimeFormat(time: string): boolean {
  return /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/.test(time);
}

export function IsValidTimeRange(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidTimeRange',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          const obj = args.object as any;

          // Skip validation if the day is closed
          if (obj.isClosed) {
            return true;
          }

          // If not closed, both openTime and closeTime must be provided
          if (!obj.openTime || !obj.closeTime) {
            return false;
          }

          // Validate time format
          if (!isValidTimeFormat(obj.openTime) || !isValidTimeFormat(obj.closeTime)) {
            return false;
          }

          // Allow 00:00 -> 00:00 as special case (24-hour operation)
          if (obj.openTime === '00:00' && obj.closeTime === '00:00') {
            return true;
          }

          // Prevent same time (except 00:00 -> 00:00)
          if (obj.openTime === obj.closeTime) {
            return false;
          }

          // Prevent cross-midnight periods - close time must be after open time
          if (spansMidnight(obj.openTime, obj.closeTime)) {
            return false;
          }

          return true;
        },
        defaultMessage(args: ValidationArguments) {
          const obj = args.object as any;
          if (obj.openTime === obj.closeTime) {
            return 'Invalid time range - open and close times cannot be the same';
          }
          if (spansMidnight(obj.openTime, obj.closeTime)) {
            return 'Cross-midnight bookings are not allowed - close time must be after open time on the same day (00:00 midnight is allowed as end of day)';
          }
          return 'Invalid time range';
        },
      },
    });
  };
}

export function IsValidAvailabilityArray(
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidAvailabilityArray',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any[], args: ValidationArguments) {
          if (!Array.isArray(value)) {
            return true; // Let other validators handle this
          }

          // Empty array is valid (availability is optional)
          if (value.length === 0) {
            return true;
          }

          // Check for duplicate days
          const daySet = new Set(value.map((item) => item.dayOfWeek));
          if (daySet.size !== value.length) {
            return false;
          }

          // Validate that at least one day is open (business rule)
          const hasOpenDay = value.some((item) => !item.isClosed);
          if (!hasOpenDay) {
            return false;
          }

          return true;
        },
        defaultMessage(args: ValidationArguments) {
          return 'Availability must have unique days and at least one open day';
        },
      },
    });
  };
}
