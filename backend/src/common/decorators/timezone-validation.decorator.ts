import {
  registerDecorator,
  ValidationOptions,
  ValidationArguments,
} from 'class-validator';
import { Injectable } from '@nestjs/common';
import { TimeZoneCoreService } from '../services/timezone-core.service';

/**
 * Enhanced custom validation decorator for timezone strings with detailed error messages
 */
export function IsValidTimeZone(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidTimeZone',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (value === null || value === undefined) return true; // Allow optional fields
          if (value === '') return false; // Empty string is invalid
          if (typeof value !== 'string') return false; // Must be string

          try {
            const timeZoneService = new TimeZoneCoreService();
            return timeZoneService.validateTimeZone(value);
          } catch (error) {
            return false;
          }
        },
        defaultMessage(args: ValidationArguments) {
          const value = args.value;

          if (value === '') {
            return `${args.property} cannot be empty. Please provide a valid timezone.`;
          }

          if (typeof value !== 'string') {
            return `${args.property} must be a string representing a valid timezone.`;
          }

          const supportedExamples = [
            'America/New_York',
            'Europe/London',
            'Asia/Tokyo',
            'Australia/Sydney',
            'UTC',
          ];

          return [
            `${args.property} '${value}' is not a valid timezone.`,
            `Please use a valid IANA timezone identifier.`,
            `Examples: ${supportedExamples.join(', ')}.`,
          ].join(' ');
        },
      },
    });
  };
}

/**
 * Validation decorator that allows fallback to a default timezone
 */
export function IsValidTimeZoneWithFallback(
  fallbackTimeZone: string = 'UTC',
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidTimeZoneWithFallback',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (value === null || value === undefined) return true; // Allow optional fields
          if (typeof value !== 'string') return false; // Must be string

          try {
            const timeZoneService = new TimeZoneCoreService();

            // If empty, use fallback
            if (value === '') {
              (args.object as any)[propertyName] = fallbackTimeZone;
              return true;
            }

            // Validate the provided timezone
            const isValid = timeZoneService.validateTimeZone(value);

            if (!isValid) {
              // Use fallback if invalid
              (args.object as any)[propertyName] = fallbackTimeZone;
              return true; // Don't fail validation, just use fallback
            }

            return true;
          } catch (error) {
            // Use fallback on any error
            (args.object as any)[propertyName] = fallbackTimeZone;
            return true;
          }
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} has been set to fallback timezone '${fallbackTimeZone}' due to invalid value.`;
        },
      },
    });
  };
}

/**
 * Validation decorator specifically for user timezone preferences
 */
export function IsUserTimeZone(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isUserTimeZone',
      target: object.constructor,
      propertyName: propertyName,
      options: validationOptions,
      validator: {
        validate(value: any, args: ValidationArguments) {
          if (value === null || value === undefined) return true; // Allow optional fields
          if (typeof value !== 'string') return false;

          // Allow empty string for user preferences (will use auto-detection)
          if (value === '') return true;

          try {
            const timeZoneService = new TimeZoneCoreService();
            return timeZoneService.validateTimeZone(value);
          } catch (error) {
            return false;
          }
        },
        defaultMessage(args: ValidationArguments) {
          const value = args.value;

          if (typeof value !== 'string') {
            return `${args.property} must be a string. Leave empty for automatic timezone detection.`;
          }

          return [
            `${args.property} '${value}' is not a valid timezone.`,
            `Please use a valid IANA timezone identifier or leave empty for automatic detection.`,
            `Examples: 'America/New_York', 'Europe/London', 'UTC', or '' (empty for auto-detection).`,
          ].join(' ');
        },
      },
    });
  };
}
