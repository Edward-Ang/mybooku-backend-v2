import { IsString, IsBoolean, IsOptional } from 'class-validator';

export class AttachPaymentMethodDto {
  @IsString()
  paymentMethodId: string;

  @IsString()
  customerId: string;

  @IsOptional()
  @IsBoolean()
  setAsDefault?: boolean; // Kept for backwards compatibility, but ignored (always set to true)
}