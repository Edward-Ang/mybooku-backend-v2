import { IsUUID } from 'class-validator';

export class BusinessIdParamDto {
  @IsUUID(7)
  businessId: string;
}
