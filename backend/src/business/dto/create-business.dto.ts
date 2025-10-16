import {
  IsNotEmpty,
  IsString,
  IsEmail,
  IsOptional,
  Length,
  IsISO31661Alpha2,
  IsISO4217CurrencyCode,
  IsUppercase,
  IsInt,
  Min,
  Max,
} from 'class-validator';

export class CreateBusinessDto {
  @IsNotEmpty()
  @IsString()
  @Length(2, 100)
  name: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsNotEmpty()
  @IsString()
  @Length(10, 1000)
  description: string;

  @IsNotEmpty()
  @IsString()
  @Length(10, 20)
  phone: string;

  @IsNotEmpty()
  @IsEmail()
  email: string;

  @IsNotEmpty()
  @IsString()
  @Length(5, 200)
  streetAddress: string;

  @IsNotEmpty()
  @IsString()
  @Length(2, 100)
  city: string;

  @IsNotEmpty()
  @IsString()
  @Length(2, 100)
  stateProvince: string;

  @IsNotEmpty()
  @IsString()
  @Length(3, 20)
  postalCode: string;

  @IsNotEmpty()
  @IsString()
  @IsUppercase()
  @IsISO31661Alpha2()
  country: string;

  @IsOptional()
  latitude?: number;

  @IsOptional()
  longitude?: number;

  @IsNotEmpty()
  @IsString()
  @IsUppercase()
  @IsISO4217CurrencyCode()
  currency: string;

  @IsNotEmpty()
  @IsString()
  @Length(3, 50)
  timeZone: string;

  @IsNotEmpty()
  @IsInt()
  @Min(1)
  @Max(50)
  maxConcurrentBookings: number;
}
