import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UploadPhotoDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  altText?: string;
}