import { IsNotEmpty, IsEnum } from 'class-validator';
import { BookingStatus } from '../enum/booking.enum';

export class UpdateBookingStatusDto {
  @IsNotEmpty()
  @IsEnum(BookingStatus)
  status: BookingStatus;
}
