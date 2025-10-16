export interface TokenMetadata {
  userId: string;
  tokenType: 'access' | 'refresh' | 'id';
  provider: 'google' | 'local';
  issuedAt: Date;
  expiresAt?: Date;
  scope?: string[];
  audience?: string;
}

export interface StoredToken {
  encryptedToken: string;
  metadata: TokenMetadata;
  hash: string;
}

export interface TokenValidationResult {
  isValid: boolean;
  token?: string;
  metadata?: TokenMetadata;
  error?: string;
}
