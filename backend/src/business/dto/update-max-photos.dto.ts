import { IsInt, Min, Max } from 'class-validator';

export class UpdateMaxPhotosDto {
  @IsInt()
  @Min(1, { message: 'Max photos must be at least 1' })
  @Max(50, { message: 'Max photos cannot exceed 50' })
  maxPhotos: number;
}