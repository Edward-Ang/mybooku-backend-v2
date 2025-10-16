import { IsNotEmpty, IsString } from 'class-validator';

export class GoogleAuthDto {
  @IsNotEmpty()
  @IsString()
  code: string;

  @IsNotEmpty()
  @IsString()
  state: string;
}

export class GoogleOAuthConfigDto {
  clientId: string;
  redirectUri: string;
  scope: string[];
  state: string;
  csrfToken?: string;
}
