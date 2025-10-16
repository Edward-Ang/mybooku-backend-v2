import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsEnum, IsIn } from 'class-validator';
import { CreateSubAccountDto } from './create-sub-account.dto';
import { SubAccountStatus } from '../enum/sub-account-status.enum';
import { UserRole } from '../../users/enum/user.enum';

export class UpdateSubAccountDto extends PartialType(CreateSubAccountDto) {
  @IsOptional()
  @IsEnum(SubAccountStatus)
  status?: SubAccountStatus;

  @IsOptional()
  @IsEnum(UserRole)
  @IsIn([UserRole.MANAGER, UserRole.STAFF])
  accessLevel?: UserRole.MANAGER | UserRole.STAFF;
}
