import { AvailabilityService } from './availability.service';
import { CreateAvailabilityDto } from './dto/create-availability.dto';
import { IdParamDto } from 'src/common/dtos/id-param.dto';
import { Controller, Post, Get, Body, Param } from '@nestjs/common';

@Controller()
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Post('business/:id/availability')
  setWeeklyAvailability(
    @Param() params: IdParamDto,
    @Body() availabilityData: CreateAvailabilityDto[],
  ) {
    return this.availabilityService.setWeeklyAvailability(
      params.id,
      availabilityData,
    );
  }

  @Get('business/:id/availability')
  getAvailability(@Param() params: IdParamDto) {
    return this.availabilityService.getAvailability(params.id);
  }
}
