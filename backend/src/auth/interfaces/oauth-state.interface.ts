export interface OAuthStateData {
  id: string;
  redirectUrl: string;
  mode: 'login' | 'signup';
  createdAt: Date;
  expiresAt: Date;
  nonce: string;
  csrfToken: string;
  clientIp?: string;
  userAgent?: string;
}

export interface OAuthStateValidationResult {
  isValid: boolean;
  stateData?: OAuthStateData;
  error?: string;
}
