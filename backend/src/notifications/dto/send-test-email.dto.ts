import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';

export class SendTestEmailDto {
  @IsEmail()
  to: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsString()
  subject: string;

  @IsOptional()
  @IsString()
  text?: string;

  @IsOptional()
  @IsString()
  html?: string;

  @IsOptional()
  @IsIn(['transactional', 'marketing'])
  type?: 'transactional' | 'marketing';
}
