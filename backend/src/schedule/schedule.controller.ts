import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ScheduleService } from './schedule.service';
import { SlotQueryDto, StaffCreateBookingDto, ServiceIdParamDto } from './dto';
import {
  SlotResponseWithTimeZoneDto,
  SlotResponseDto,
} from './dto/slot-response.dto';
import { IdParamDto } from '../common/dtos/id-param.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RoleGuard } from '../auth/guards/role.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UserRole } from '../users/enum/user.enum';

@Controller()
@UseGuards(JwtAuthGuard, RoleGuard)
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get('business/:id/schedule/services/active')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.OWNER)
  async getActiveServices(@Param() params: IdParamDto) {
    return this.scheduleService.getActiveServices(params.id);
  }

  /**
   * Get all time slots (both available and unavailable) for a service
   * Returns SlotResponse containing:
   * - availableSlots: Array of bookable time slots
   * - unavailableSlots: Array of fully booked time slots
   * - hourlyGroups: Slots organized by hour for display purposes
   * - timezone information when userTimeZone is provided
   */
  @Get('business/:id/schedule/services/:serviceId/slots')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.OWNER)
  async getAllSlots(
    @Param() params: ServiceIdParamDto,
    @Query() query: SlotQueryDto,
  ): Promise<SlotResponseWithTimeZoneDto | SlotResponseDto> {
    if (query.userTimeZone) {
      return this.scheduleService.calculateAllSlotsWithTimeZone(
        params.id,
        params.serviceId,
        new Date(query.startDate),
        query.endDate ? new Date(query.endDate) : undefined,
        query.filterPastSlots,
        query.userTimeZone,
      );
    }

    return this.scheduleService.calculateAllSlots(
      params.id,
      params.serviceId,
      new Date(query.startDate),
      query.endDate ? new Date(query.endDate) : undefined,
      query.filterPastSlots,
    );
  }

  /**
   * Get only available time slots for a service (legacy endpoint)
   * Returns array of TimeSlot objects that have available capacity
   * Supports timezone context when userTimeZone parameter is provided
   */
  @Get('business/:id/schedule/services/:serviceId/available-slots')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.OWNER)
  async getAvailableSlots(
    @Param() params: ServiceIdParamDto,
    @Query() query: SlotQueryDto,
  ) {
    return this.scheduleService.calculateAvailableSlots(
      params.id,
      params.serviceId,
      new Date(query.startDate),
      query.endDate ? new Date(query.endDate) : undefined,
      query.filterPastSlots,
      query.userTimeZone,
    );
  }

  @Post('business/:id/schedule/bookings')
  @Roles(UserRole.STAFF, UserRole.MANAGER, UserRole.OWNER)
  async createStaffBooking(
    @Param() params: IdParamDto,
    @Body() createBookingDto: StaffCreateBookingDto,
  ) {
    return this.scheduleService.createStaffBooking(
      params.id,
      createBookingDto,
      createBookingDto.userTimeZone,
    );
  }
}
