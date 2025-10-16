import { PartialType } from '@nestjs/mapped-types';
import { CreateAvailabilityDto } from './create-availability.dto';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateAvailabilityDto extends PartialType(CreateAvailabilityDto) {
  @IsOptional()
  @IsBoolean()
  isClosed?: boolean;
}
