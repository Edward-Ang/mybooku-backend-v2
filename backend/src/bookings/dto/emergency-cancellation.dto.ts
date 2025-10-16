import { IsUUID, IsOptional, IsString } from 'class-validator';

export class EmergencyCancellationDto {
  @IsUUID()
  userId: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
