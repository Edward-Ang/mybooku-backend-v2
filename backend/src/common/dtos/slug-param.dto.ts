import { IsNotEmpty, IsString } from 'class-validator';

export class SlugParamDto {
  @IsNotEmpty()
  @IsString()
  slug: string;
}
