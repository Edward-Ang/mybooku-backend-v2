export interface SecurityValidationResult {
  isValid: boolean;
  error?: string;
  riskLevel?: 'low' | 'medium' | 'high';
}

export interface OAuthSecurityContext {
  clientIp?: string;
  userAgent?: string;
  referer?: string;
  timestamp: Date;
}
