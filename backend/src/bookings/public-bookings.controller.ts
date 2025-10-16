import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { SlugParamDto } from 'src/common/dtos/slug-param.dto';
import {
  Controller,
  Post,
  Body,
  Param,
} from '@nestjs/common';

@Controller('public/business')
export class PublicBookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post(':slug/book')
  createPublicBooking(
    @Param() params: SlugParamDto,
    @Body() createBookingDto: CreateBookingDto,
  ) {
    return this.bookingsService.createPublicBooking(
      params.slug,
      createBookingDto,
      createBookingDto.userTimeZone,
    );
  }
}
