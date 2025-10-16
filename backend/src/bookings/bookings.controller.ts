import { BookingsService } from './bookings.service';
import { IdParamDto } from 'src/common/dtos/id-param.dto';
import { CreateBookingDto } from './dto/create-booking.dto';
import { SlugParamDto } from 'src/common/dtos/slug-param.dto';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { DateRangeQueryDto } from './dto/date-range-query.dto';
import { StatusFilterDto } from './dto/status-filter.dto';
import { HourlyGroupResponseDto } from './dto/hourly-group-response.dto';
import { EmergencyCancellationDto } from './dto/emergency-cancellation.dto';
import { SearchBookingsDto } from './dto/search-bookings.dto';
import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Patch,
  Query,
  Put,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { BookingStatus } from './enum/booking.enum';
import { LimitGuard } from '../subscriptions/guards';
import { CheckLimit } from '../subscriptions/decorators';
import { UsageIncrementInterceptor } from '../subscriptions/interceptors/usage-increment.interceptor';
import { LimitType } from '../subscriptions/enum';

@Controller()
export class BookingsController {
  constructor(private readonly bookingsService: BookingsService) {}

  @Post('business/:slug/book')
  @UseGuards(LimitGuard)
  @UseInterceptors(UsageIncrementInterceptor)
  @CheckLimit({
    limitType: LimitType.BOOKINGS_PER_MONTH,
    incrementOnSuccess: true,
    businessIdParam: 'businessId',
  })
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

  @Get('business/:id/bookings')
  findByBusinessId(@Param() params: IdParamDto) {
    return this.bookingsService.findByBusinessId(params.id);
  }

  @Get('business/:id/bookings/search')
  searchBookings(
    @Param() params: IdParamDto,
    @Query() query: SearchBookingsDto,
  ) {
    return this.bookingsService.searchBookings(
      params.id,
      query.search,
      query.status,
      query.page,
      query.limit,
    );
  }

  @Get('business/:id/bookings/today-upcoming')
  findTodaysUpcoming(
    @Param() params: IdParamDto,
    @Query() query: StatusFilterDto,
  ) {
    if (query.status) {
      return this.bookingsService.findTodaysByStatus(params.id, query.status);
    }
    return this.bookingsService.findTodaysUpcoming(params.id);
  }

  @Get('business/:id/bookings/today-upcoming/status/:status')
  findTodaysUpcomingByStatus(
    @Param() params: IdParamDto,
    @Param('status') status: BookingStatus,
  ) {
    return this.bookingsService.findTodaysByStatus(params.id, status);
  }

  @Get('business/:id/bookings/today-upcoming/grouped-by-hour')
  async findTodaysUpcomingGroupedByHour(
    @Param() params: IdParamDto,
  ): Promise<HourlyGroupResponseDto> {
    const hourlyGroups = await this.bookingsService.groupTodaysBookingsByHour(
      params.id,
    );
    return { hourlyGroups };
  }

  @Get('business/:id/bookings/future')
  findFutureBookings(
    @Param() params: IdParamDto,
    @Query() query: DateRangeQueryDto,
  ) {
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;
    return this.bookingsService.findFutureBookings(
      params.id,
      startDate,
      endDate,
      query.page,
      query.limit,
      query.userTimeZone,
    );
  }

  @Get('business/:id/bookings/past')
  findPastBookings(
    @Param() params: IdParamDto,
    @Query() query: DateRangeQueryDto,
  ) {
    const startDate = query.startDate ? new Date(query.startDate) : undefined;
    const endDate = query.endDate ? new Date(query.endDate) : undefined;
    return this.bookingsService.findPastBookings(
      params.id,
      startDate,
      endDate,
      query.page,
      query.limit,
      query.userTimeZone,
      query.userId,
    );
  }

  @Get('business/:id/bookings/today-count')
  async getTodaysUpcomingCount(@Param() params: IdParamDto) {
    const count = await this.bookingsService.getTodaysUpcomingCount(params.id);
    return { count };
  }

  @Get('business/:id/bookings/stats')
  async getBookingStats(@Param() params: IdParamDto) {
    return this.bookingsService.getBookingStats(params.id);
  }

  @Patch('bookings/:id/status')
  updateStatus(
    @Param() params: IdParamDto,
    @Body() updateBookingStatusDto: UpdateBookingStatusDto,
  ) {
    return this.bookingsService.updateStatus(params.id, updateBookingStatusDto);
  }

  @Get('bookings/:id/cancellation-eligibility')
  async checkCancellationEligibility(
    @Param() params: IdParamDto,
    @Query('userId') userId: string,
  ) {
    return this.bookingsService.validateCancellationEligibility(
      params.id,
      userId,
    );
  }

  @Put('bookings/:id/cancel-emergency')
  async cancelBookingEmergency(
    @Param() params: IdParamDto,
    @Body() cancellationDto: EmergencyCancellationDto,
  ) {
    return this.bookingsService.cancelBookingEmergency(
      params.id,
      cancellationDto.userId,
      cancellationDto.reason,
    );
  }
}
