import { Booking } from '../entities/booking.entity';

export class HourlyBookingGroupDto {
  hour: number;
  displayHour: string;
  bookingCount: number;
  bookings: Booking[];
}

export class HourlyGroupResponseDto {
  hourlyGroups: HourlyBookingGroupDto[];
}
