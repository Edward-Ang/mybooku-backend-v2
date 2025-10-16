import { IsUUID } from 'class-validator';

export class ServiceIdParamDto {
  @IsUUID(7)
  id: string;

  @IsUUID(7)
  serviceId: string;
}
