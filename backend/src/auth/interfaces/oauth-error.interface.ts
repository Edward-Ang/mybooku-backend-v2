export interface OAuthError {
  code: string;
  message: string;
  statusCode: number;
  details?: any;
  timestamp: Date;
  context?: string;
}

export interface OAuthErrorResponse {
  error: string;
  error_description: string;
  error_uri?: string;
  state?: string;
}
