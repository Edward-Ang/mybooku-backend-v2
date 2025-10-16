import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OAuth2Client } from 'google-auth-library';

export interface EmailAddress {
  name?: string;
  email: string;
}

export interface SendEmailOptions {
  to: EmailAddress | EmailAddress[];
  subject: string;
  html?: string;
  text?: string;
  from?: EmailAddress; // default to authenticated account
  cc?: EmailAddress | EmailAddress[];
  bcc?: EmailAddress | EmailAddress[];
  headers?: Record<string, string>;
}

@Injectable()
export class GmailEmailService {
  private readonly logger = new Logger(GmailEmailService.name);
  private readonly oauth2Client: OAuth2Client;

  constructor(private readonly configService: ConfigService) {
    const clientId = this.configService.get<string>('app.google.clientId');
    const clientSecret = this.configService.get<string>(
      'app.google.clientSecret',
    );
    const redirectUri = this.configService.get<string>(
      'app.google.redirectUri',
    );

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth credentials are not configured');
    }

    this.oauth2Client = new OAuth2Client(clientId, clientSecret, redirectUri);

    const refreshToken = process.env.GMAIL_REFRESH_TOKEN;

    if (refreshToken) {
      this.oauth2Client.setCredentials({
        refresh_token: refreshToken,
      });
      this.logger.log('Gmail OAuth2 client configured with refresh token');
    } else {
      this.logger.warn('No Gmail refresh token found in environment variables');
    }
  }

  async sendTransactionalEmail(options: SendEmailOptions): Promise<string> {
    return this.sendEmail(options, { 'X-Email-Category': 'Transactional' });
  }

  async sendMarketingEmail(options: SendEmailOptions): Promise<string> {
    const marketingHeaders = {
      'X-Email-Category': 'Marketing',
      'List-Unsubscribe': '<mailto:unsubscribe@example.com>',
    };
    return this.sendEmail(options, marketingHeaders);
  }

  async sendEmail(
    options: SendEmailOptions,
    extraHeaders?: Record<string, string>,
  ): Promise<string> {
    const rawMessage = this.buildMimeMessage(options, extraHeaders);
    const encodedMessage = this.base64UrlEncode(rawMessage);

    try {
      const accessToken = await this.getValidAccessToken();
      const response = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ raw: encodedMessage }),
        },
      );

      if (!response.ok) {
        const body = await response.text();
        throw new Error(`Gmail API error: ${response.status} ${body}`);
      }

      const data = await response.json();
      this.logger.log(`Email sent. Gmail ID: ${data.id}`);
      return data.id || '';
    } catch (error: any) {
      this.logger.error(
        'Failed to send email via Gmail API',
        error?.message || error,
      );
      throw error;
    }
  }

  private async getValidAccessToken(): Promise<string> {
    try {
      const tokenResponse = await this.oauth2Client.getAccessToken();
      const token =
        typeof tokenResponse === 'string'
          ? tokenResponse
          : tokenResponse?.token;
      if (token) {
        return token;
      }
    } catch (error) {
      this.logger.warn(
        'Failed to get access token via refresh:',
        error?.message,
      );
    }

    if (this.oauth2Client.credentials?.access_token) {
      return this.oauth2Client.credentials.access_token;
    }

    if (process.env.GMAIL_ACCESS_TOKEN) {
      return process.env.GMAIL_ACCESS_TOKEN;
    }

    throw new Error('No valid Google access token available for Gmail API');
  }

  private buildMimeMessage(
    options: SendEmailOptions,
    extraHeaders?: Record<string, string>,
  ): string {
    const from = this.formatAddress(options.from) || 'me';
    const to = this.formatAddresses(options.to);
    const cc = this.formatAddresses(options.cc);
    const bcc = this.formatAddresses(options.bcc);
    const subject = this.sanitizeHeader(options.subject);

    const headers: string[] = [];
    headers.push(`From: ${from}`);
    headers.push(`To: ${to}`);
    if (cc) headers.push(`Cc: ${cc}`);
    if (bcc) headers.push(`Bcc: ${bcc}`);
    headers.push('MIME-Version: 1.0');
    headers.push(`Subject: ${subject}`);
    if (options.headers) {
      for (const [key, value] of Object.entries(options.headers)) {
        headers.push(
          `${this.sanitizeHeader(key)}: ${this.sanitizeHeader(value)}`,
        );
      }
    }
    if (extraHeaders) {
      for (const [key, value] of Object.entries(extraHeaders)) {
        headers.push(
          `${this.sanitizeHeader(key)}: ${this.sanitizeHeader(value)}`,
        );
      }
    }

    const hasHtml = Boolean(options.html);
    const hasText = Boolean(options.text);

    if (hasHtml && hasText) {
      const boundary = 'mixed_boundary_001';
      headers.push(
        `Content-Type: multipart/alternative; boundary="${boundary}"`,
      );
      const parts = [
        `--${boundary}`,
        'Content-Type: text/plain; charset=UTF-8',
        '',
        options.text || '',
        `--${boundary}`,
        'Content-Type: text/html; charset=UTF-8',
        '',
        options.html || '',
        `--${boundary}--`,
        '',
      ];
      return headers.join('\r\n') + '\r\n\r\n' + parts.join('\r\n');
    }

    if (hasHtml) {
      headers.push('Content-Type: text/html; charset=UTF-8');
      return headers.join('\r\n') + '\r\n\r\n' + (options.html || '');
    }

    headers.push('Content-Type: text/plain; charset=UTF-8');
    return headers.join('\r\n') + '\r\n\r\n' + (options.text || '');
  }

  private base64UrlEncode(str: string): string {
    return Buffer.from(str)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/g, '');
  }

  private formatAddress(address?: EmailAddress): string | null {
    if (!address) return null;
    return address.name
      ? `${this.sanitizeHeader(address.name)} <${address.email}>`
      : address.email;
  }

  private formatAddresses(addresses?: EmailAddress | EmailAddress[]): string {
    if (!addresses) return '';
    const list = Array.isArray(addresses) ? addresses : [addresses];
    return list
      .map((a) => this.formatAddress(a))
      .filter(Boolean)
      .join(', ');
  }

  private sanitizeHeader(value: string): string {
    return value.replace(/\r|\n/g, ' ').trim();
  }
}
