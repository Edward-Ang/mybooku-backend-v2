import { IsEnum, IsOptional } from 'class-validator';
import { BookingStatus } from '../enum/booking.enum';

export class StatusFilterDto {
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;
}
