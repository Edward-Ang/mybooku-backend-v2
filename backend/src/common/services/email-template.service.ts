import { Injectable, Logger } from '@nestjs/common';
import * as Handlebars from 'handlebars';
import * as fs from 'fs';
import * as path from 'path';
import {
  BookingEmailData,
  TemplateValidationResult,
  EmailTemplateOptions,
  EmailRenderOptions,
  EmailTemplateType,
  EMAIL_TEMPLATE_TYPES,
} from '../interfaces/email-template.interface';

@Injectable()
export class EmailTemplateService {
  private readonly logger = new Logger(EmailTemplateService.name);
  private readonly templatesPath: string;
  private compiledTemplates: Map<string, HandlebarsTemplateDelegate> =
    new Map();

  constructor() {
    // Templates are now in the root templates directory
    this.templatesPath = path.join(process.cwd(), 'templates', 'email');
    this.logger.log(`Templates path: ${this.templatesPath}`);
    this.registerHelpers();
  }

  /**
   * Render booking details email template
   */
  async renderBookingDetails(
    data: BookingEmailData,
    options?: EmailRenderOptions,
  ): Promise<string> {
    if (options?.validateData) {
      const validation = this.validateBookingEmailData(data);
      if (!validation.isValid) {
        throw new Error(
          `Template data validation failed: ${validation.errors.join(', ')}`,
        );
      }
    }

    const template = await this.getTemplate('booking-details.hbs');
    return template(data);
  }

  /**
   * Render any email template by type
   */
  async renderTemplate(
    templateType: EmailTemplateType,
    data: any,
    options?: EmailRenderOptions,
  ): Promise<string> {
    const templateFile = this.getTemplateFileName(templateType);
    const template = await this.getTemplate(templateFile);
    return template(data);
  }

  /**
   * Get template file name by type
   */
  private getTemplateFileName(templateType: EmailTemplateType): string {
    const templateMap: Record<EmailTemplateType, string> = {
      [EMAIL_TEMPLATE_TYPES.BOOKING_CONFIRMATION]: 'booking-details.hbs',
      [EMAIL_TEMPLATE_TYPES.BOOKING_REMINDER]: 'booking-reminder.hbs',
      [EMAIL_TEMPLATE_TYPES.BOOKING_CANCELLATION]: 'booking-cancellation.hbs',
      [EMAIL_TEMPLATE_TYPES.BOOKING_RESCHEDULE]: 'booking-reschedule.hbs',
      [EMAIL_TEMPLATE_TYPES.WELCOME]: 'welcome.hbs',
      [EMAIL_TEMPLATE_TYPES.PROMOTIONAL]: 'promotional.hbs',
      [EMAIL_TEMPLATE_TYPES.REVIEW_REQUEST]: 'review-request.hbs',
      [EMAIL_TEMPLATE_TYPES.PAYMENT_CONFIRMATION]: 'payment-confirmation.hbs',
      [EMAIL_TEMPLATE_TYPES.FEEDBACK_REQUEST]: 'feedback-request.hbs',
      [EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_EXPIRING]: 'subscription-expiring.hbs',
      [EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_EXPIRED]: 'subscription-expired.hbs',
      [EMAIL_TEMPLATE_TYPES.PAYMENT_FAILED]: 'payment-failed.hbs',
      [EMAIL_TEMPLATE_TYPES.PAYMENT_SUCCESS]: 'payment-success.hbs',
      [EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_UPGRADED]: 'subscription-upgraded.hbs',
      [EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_CANCELLED]: 'subscription-cancelled.hbs',
    };

    return templateMap[templateType] || 'booking-details.hbs';
  }

  /**
   * Get compiled template, caching for performance
   */
  private async getTemplate(
    templateName: string,
  ): Promise<HandlebarsTemplateDelegate> {
    if (this.compiledTemplates.has(templateName)) {
      return this.compiledTemplates.get(templateName)!;
    }

    const templatePath = path.join(this.templatesPath, templateName);

    try {
      const templateContent = await fs.promises.readFile(templatePath, 'utf8');
      const compiledTemplate = Handlebars.compile(templateContent);

      this.compiledTemplates.set(templateName, compiledTemplate);
      this.logger.log(`Compiled template: ${templateName}`);

      return compiledTemplate;
    } catch (error) {
      this.logger.error(`Failed to load template ${templateName}:`, error);
      throw new Error(
        `Template ${templateName} not found or could not be compiled`,
      );
    }
  }

  /**
   * Register custom Handlebars helpers
   */
  private registerHelpers(): void {
    // Date formatting helper
    Handlebars.registerHelper(
      'formatDate',
      function (date: Date | string, format: string) {
        if (!date) return '';

        const dateObj = typeof date === 'string' ? new Date(date) : date;
        if (isNaN(dateObj.getTime())) return '';

        // Simple format mapping - you can extend this with a proper date library like date-fns
        switch (format) {
          case 'EEEE, MMMM do, yyyy':
            return dateObj.toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            });
          case 'h:mm a':
            return dateObj.toLocaleTimeString('en-US', {
              hour: 'numeric',
              minute: '2-digit',
              hour12: true,
            });
          case 'yyyy-MM-dd':
            return dateObj.toISOString().split('T')[0];
          case 'short':
            return dateObj.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
          default:
            return dateObj.toLocaleDateString();
        }
      },
    );

    // Equality helper
    Handlebars.registerHelper('eq', function (a: any, b: any) {
      return a === b;
    });

    // Or helper for multiple conditions
    Handlebars.registerHelper('or', function (...args: any[]) {
      // Remove the last argument which is the options object
      const values = args.slice(0, -1);
      return values.some((value) => !!value);
    });

    // Unless helper (opposite of if)
    Handlebars.registerHelper(
      'unless',
      function (conditional: any, options: any) {
        if (!conditional) {
          return options.fn(this);
        } else {
          return options.inverse(this);
        }
      },
    );

    // Currency formatting helper
    Handlebars.registerHelper(
      'currency',
      function (amount: number, currency = 'USD') {
        if (typeof amount !== 'number') return amount;

        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: currency,
        }).format(amount);
      },
    );

    // Capitalize helper
    Handlebars.registerHelper('capitalize', function (str: string) {
      if (typeof str !== 'string') return str;
      return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
    });

    // Truncate helper
    Handlebars.registerHelper(
      'truncate',
      function (str: string, length: number) {
        if (typeof str !== 'string') return str;
        if (str.length <= length) return str;
        return str.substring(0, length) + '...';
      },
    );

    // URL helper for safe URL generation
    Handlebars.registerHelper(
      'url',
      function (baseUrl: string, path: string, params?: Record<string, any>) {
        try {
          const url = new URL(path, baseUrl);
          if (params) {
            Object.entries(params).forEach(([key, value]) => {
              url.searchParams.set(key, String(value));
            });
          }
          return url.toString();
        } catch (error) {
          return path;
        }
      },
    );
  }

  /**
   * Clear template cache (useful for development)
   */
  clearTemplateCache(): void {
    this.compiledTemplates.clear();
    this.logger.log('Template cache cleared');
  }

  /**
   * Get available templates
   */
  async getAvailableTemplates(): Promise<string[]> {
    try {
      const files = await fs.promises.readdir(this.templatesPath);
      return files.filter((file) => file.endsWith('.hbs'));
    } catch (error) {
      this.logger.error('Failed to read templates directory:', error);
      return [];
    }
  }

  /**
   * Validate template data against required fields
   */
  validateBookingEmailData(data: BookingEmailData): TemplateValidationResult {
    const errors: string[] = [];

    // Required fields
    if (!data.booking?.id) errors.push('booking.id is required');
    if (!data.booking?.reference) errors.push('booking.reference is required');
    if (!data.booking?.startTime) errors.push('booking.startTime is required');
    if (!data.customer?.name) errors.push('customer.name is required');
    if (!data.customer?.email) errors.push('customer.email is required');
    if (!data.business?.name) errors.push('business.name is required');
    if (!data.service?.name) errors.push('service.name is required');

    // Validate dates
    if (data.booking?.startTime) {
      const startTime = new Date(data.booking.startTime);
      if (isNaN(startTime.getTime())) {
        errors.push('booking.startTime must be a valid date');
      }
    }

    if (data.booking?.endTime) {
      const endTime = new Date(data.booking.endTime);
      if (isNaN(endTime.getTime())) {
        errors.push('booking.endTime must be a valid date');
      }
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (data.customer?.email && !emailRegex.test(data.customer.email)) {
      errors.push('customer.email must be a valid email address');
    }

    // Validate status if provided
    if (
      data.booking?.status &&
      !['approved', 'pending', 'cancelled', 'completed', 'no-show'].includes(
        data.booking.status,
      )
    ) {
      errors.push(
        'booking.status must be one of: approved, pending, cancelled, completed, no-show',
      );
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Create sample booking email data for testing
   */
  createSampleBookingData(): BookingEmailData {
    return {
      booking: {
        id: 'booking-123',
        reference: 'REF-2024-001',
        bookingNumber: 'BK-2024-001',
        status: 'approved',
        startTime: new Date('2024-01-15T14:00:00Z'),
        endTime: new Date('2024-01-15T15:00:00Z'),
        timezone: 'America/New_York',
        notes: 'Please arrive 10 minutes early for check-in.',
      },
      customer: {
        name: 'John Doe',
        email: 'john.doe@example.com',
        phone: '+1 (555) 123-4567',
      },
      business: {
        name: 'Elite Wellness Spa',
        address: '456 Oak Avenue, New York, NY 10001',
        phone: '+1 (555) 987-6543',
        email: 'contact@elitewellness.com',
        website: 'https://elitewellness.com',
      },
      service: {
        name: 'Deep Tissue Massage',
        duration: 60,
        price: 120,
      },
      links: {
        reschedule: 'https://mybooku.com/reschedule/booking-123',
        cancel: 'https://mybooku.com/cancel/booking-123',
        calendar: 'https://mybooku.com/calendar/booking-123.ics',
        unsubscribe:
          'https://mybooku.com/unsubscribe?email=john.doe@example.com',
        businessProfile: 'https://mybooku.com/business/elite-wellness-spa',
      },
    };
  }
}
