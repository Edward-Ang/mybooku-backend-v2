import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsEnum,
  IsNumber,
  IsPositive,
  Length,
  MaxLength,
} from 'class-validator';
import { ServicePaymentOption } from '../enum/service.enum';

export class CreateServiceDto {
  @IsNotEmpty()
  @IsString()
  @Length(2, 100)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(1440) // 24 hours in minutes
  durationMin: number;

  @IsNotEmpty()
  @IsEnum(ServicePaymentOption)
  paymentOption: ServicePaymentOption;

  @IsOptional()
  @IsNumber()
  @IsPositive()
  price?: number | null;
}
