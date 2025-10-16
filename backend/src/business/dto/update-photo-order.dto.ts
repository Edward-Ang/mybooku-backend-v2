import { IsArray, IsUUID, IsNumber, ValidateNested, Min } from 'class-validator';
import { Type } from 'class-transformer';

export class PhotoOrderUpdateDto {
  @IsUUID()
  photoId: string;

  @IsNumber()
  @Min(0)
  newOrder: number;
}

export class UpdatePhotoOrderDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PhotoOrderUpdateDto)
  updates: PhotoOrderUpdateDto[];
}