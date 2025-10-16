import {
  IsNotEmpty,
  IsString,
  Length,
  IsEmail,
  MinLength,
  IsEnum,
  IsIn,
  IsOptional,
  IsUrl,
} from 'class-validator';
import { UserRole } from '../../users/enum/user.enum';

export class CreateSubAccountDto {
  @IsNotEmpty()
  @IsString()
  @Length(2, 50)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsEnum(UserRole)
  @IsIn([UserRole.MANAGER, UserRole.STAFF])
  accessLevel: UserRole.MANAGER | UserRole.STAFF;

  @IsOptional()
  @IsString()
  bio?: string;

  @IsOptional()
  @IsString()
  specializations?: string;

  @IsOptional()
  @IsUrl()
  profileImageUrl?: string;
}
