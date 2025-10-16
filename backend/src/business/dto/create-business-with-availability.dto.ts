import { Type } from 'class-transformer';
import {
  IsOptional,
  ValidateNested,
  ArrayMinSize,
  ArrayMaxSize,
} from 'class-validator';
import { CreateBusinessDto } from './create-business.dto';
import { CreateAvailabilityDto } from '../../availability/dto/create-availability.dto';
import { IsValidAvailabilityArray } from '../../availability/dto/validators/time-range.validator';

export class CreateBusinessWithAvailabilityDto extends CreateBusinessDto {
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CreateAvailabilityDto)
  @ArrayMinSize(0)
  @ArrayMaxSize(7)
  @IsValidAvailabilityArray()
  availability?: CreateAvailabilityDto[];
}
