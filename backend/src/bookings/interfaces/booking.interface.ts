import { Booking } from '../entities/booking.entity';
import { TimeZoneInfo, DateTimeWithTimeZone } from './timezone.interface';

export interface BookingWithTimeZoneDto
  extends Omit<
    Booking,
    'startTime' | 'endTime' | 'generateId' | 'generateBookingNumber'
  > {
  startTime: Date;
  endTime: Date;
  businessTimeZone: string;
  userTimeZone?: string;
  displayTimes: {
    startTime: DateTimeWithTimeZone;
    endTime: DateTimeWithTimeZone;
    businessTime?: {
      startTime: string;
      endTime: string;
      timeZone: string;
      abbreviation: string;
    };
    userTime?: {
      startTime: string;
      endTime: string;
      timeZone: string;
      abbreviation: string;
    };
  };
  timeZoneInfo: {
    business: TimeZoneInfo;
    user?: TimeZoneInfo;
    hasDifferentTimeZones: boolean;
  };
}

export interface BookingConfirmationDto {
  booking: BookingWithTimeZoneDto;
  confirmationMessage: string;
  emailSent: boolean;
  nextSteps?: string[];
}
