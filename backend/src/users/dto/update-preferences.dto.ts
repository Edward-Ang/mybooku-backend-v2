import {
  IsOptional,
  IsBoolean,
  IsNumber,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

class EmailPreferencesDto {
  @IsOptional()
  @IsBoolean()
  bookingConfirmations?: boolean;

  @IsOptional()
  @IsBoolean()
  bookingReminders?: boolean;

  @IsOptional()
  @IsBoolean()
  cancellations?: boolean;

  @IsOptional()
  @IsBoolean()
  systemUpdates?: boolean;
}

class PushPreferencesDto {
  @IsOptional()
  @IsBoolean()
  bookingReminders?: boolean;

  @IsOptional()
  @IsBoolean()
  bookingCancellations?: boolean;

  @IsOptional()
  @IsNumber()
  reminderTiming?: number;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}

class SmsPreferencesDto {
  @IsOptional()
  @IsBoolean()
  bookingReminders?: boolean;

  @IsOptional()
  @IsBoolean()
  emergencyAlerts?: boolean;
}

export class UpdatePreferencesDto {
  @IsOptional()
  @ValidateNested()
  @Type(() => EmailPreferencesDto)
  email?: EmailPreferencesDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => PushPreferencesDto)
  push?: PushPreferencesDto;

  @IsOptional()
  @ValidateNested()
  @Type(() => SmsPreferencesDto)
  sms?: SmsPreferencesDto;
}
