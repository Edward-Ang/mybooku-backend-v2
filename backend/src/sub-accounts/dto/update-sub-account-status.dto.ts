import { IsEnum, IsNotEmpty } from 'class-validator';
import { SubAccountStatus } from '../enum/sub-account-status.enum';

export class UpdateSubAccountStatusDto {
  @IsNotEmpty()
  @IsEnum(SubAccountStatus)
  status: SubAccountStatus;
}
