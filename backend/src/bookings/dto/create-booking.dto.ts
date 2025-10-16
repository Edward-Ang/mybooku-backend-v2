import {
  IsNotEmpty,
  IsString,
  IsEmail,
  IsUUID,
  IsDateString,
  IsOptional,
} from 'class-validator';
import { IsValidTimeZone } from '../../common/decorators/timezone-validation.decorator';

export class CreateBookingDto {
  @IsNotEmpty()
  @IsUUID()
  businessId: string;

  @IsNotEmpty()
  @IsUUID()
  serviceId: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsNotEmpty()
  @IsString()
  customerName: string;

  @IsNotEmpty()
  @IsEmail()
  customerEmail: string;

  @IsNotEmpty()
  @IsString()
  customerPhone: string;

  @IsNotEmpty()
  @IsDateString()
  startTime: string;

  @IsNotEmpty()
  @IsDateString()
  endTime: string;

  @IsOptional()
  @IsString()
  @IsValidTimeZone()
  userTimeZone?: string;

  @IsOptional()
  @IsString()
  @IsValidTimeZone()
  businessTimeZone?: string;
}
