import { IsEnum, IsNotEmpty, IsIn } from 'class-validator';
import { UserRole } from '../../users/enum/user.enum';

export class UpdateAccessLevelDto {
  @IsNotEmpty()
  @IsEnum(UserRole)
  @IsIn([UserRole.MANAGER, UserRole.STAFF])
  accessLevel: UserRole.MANAGER | UserRole.STAFF;
}
