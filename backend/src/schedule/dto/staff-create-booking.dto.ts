import { CreateBookingDto } from '../../bookings/dto/create-booking.dto';

export class StaffCreateBookingDto extends CreateBookingDto {
  // Inherits all properties from CreateBookingDto:
  // - businessId: string
  // - serviceId: string
  // - userId?: string (optional)
  // - customerName: string
  // - customerEmail: string
  // - customerPhone: string
  // - startTime: string
  // - endTime: string
  // - userTimeZone?: string (timezone context)
}
