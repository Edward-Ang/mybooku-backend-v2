import { Injectable, Logger } from '@nestjs/common';
import { EmailTemplateService } from '../common/services/email-template.service';
import { GmailEmailService } from '../common/services/gmail-email.service';
import { BusinessService } from '../business/business.service';
import { ServicesService } from '../services/services.service';
import { UsersService } from '../users/users.service';
import {
  BookingEmailData,
  EMAIL_TEMPLATE_TYPES,
  BookingStatus,
} from '../common/interfaces/email-template.interface';

export interface BookingEmailContext {
  bookingId: string;
  businessId: string;
  customerId: string | undefined;
  serviceId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  serviceName: string;
  startTime: Date;
  endTime: Date;
  timezone?: string;
  bookingReference: string;
  bookingNumber?: string;
  status: BookingStatus;
  notes?: string;
  cancellationReason?: string;
  price?: number;
  duration?: number;
}

@Injectable()
export class BookingEmailService {
  private readonly logger = new Logger(BookingEmailService.name);

  constructor(
    private readonly emailTemplateService: EmailTemplateService,
    private readonly gmailEmailService: GmailEmailService,
    private readonly businessService: BusinessService,
    private readonly servicesService: ServicesService,
    private readonly usersService: UsersService,
  ) {}

  /**
   * Send booking confirmation email to customer
   */
  async sendBookingConfirmationEmail(
    context: BookingEmailContext,
  ): Promise<void> {
    try {
      const emailData = await this.buildBookingEmailData(context);
      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.BOOKING_CONFIRMATION,
        emailData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.customerEmail,
          name: context.customerName,
        },
        subject: `Booking Confirmed - ${context.serviceName} at ${emailData.business.name}`,
        html: htmlContent,
      });

      this.logger.log(
        `Booking confirmation email sent for booking ${context.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send booking confirmation email for booking ${context.bookingId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Send booking cancellation email to customer
   */
  async sendBookingCancellationEmail(
    context: BookingEmailContext,
  ): Promise<void> {
    try {
      const emailData = await this.buildBookingEmailData(context);
      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.BOOKING_CANCELLATION,
        emailData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.customerEmail,
          name: context.customerName,
        },
        subject: `Booking Cancelled - ${context.serviceName} at ${emailData.business.name}`,
        html: htmlContent,
      });

      this.logger.log(
        `Booking cancellation email sent for booking ${context.bookingId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send booking cancellation email for booking ${context.bookingId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Build email data structure from booking context
   */
  private formatBusinessAddress(business: any): string {
    const parts: string[] = [];

    if (business.streetAddress) {
      parts.push(business.streetAddress);
    }

    const cityStateParts: string[] = [];
    if (business.city) cityStateParts.push(business.city);
    if (business.stateProvince) cityStateParts.push(business.stateProvince);
    if (business.postalCode) cityStateParts.push(business.postalCode);

    if (cityStateParts.length > 0) {
      parts.push(cityStateParts.join(', '));
    }

    if (business.country) {
      parts.push(business.country);
    }

    return parts.join(', ');
  }

  private async buildBookingEmailData(
    context: BookingEmailContext,
  ): Promise<BookingEmailData> {
    try {
      // Fetch business details
      const business = await this.businessService.findOne(context.businessId);
      if (!business) {
        throw new Error(`Business not found: ${context.businessId}`);
      }

      // Fetch service details (if service info is missing)
      let serviceData = {
        name: context.serviceName,
        duration: context.duration,
        price: context.price,
      };

      try {
        const service = await this.servicesService.findOne(context.serviceId);
        if (service) {
          serviceData = {
            name: service.name,
            duration: service.durationMin,
            price: service.price || undefined,
          };
        }
      } catch (error) {
        this.logger.warn(
          `Could not fetch service details for ${context.serviceId}, using context data`,
        );
      }

      const baseUrl = process.env.FRONTEND_URL || 'https://mybooku.com';
      const businessSlug = business.slug || business.id;

      const emailData: BookingEmailData = {
        booking: {
          id: context.bookingId,
          reference: context.bookingReference,
          bookingNumber: context.bookingNumber || context.bookingReference,
          status: context.status,
          startTime: context.startTime,
          endTime: context.endTime,
          timezone: context.timezone || business.timeZone || 'UTC',
          notes: context.notes,
          cancellationReason: context.cancellationReason,
        },
        customer: {
          name: context.customerName,
          email: context.customerEmail,
          phone: context.customerPhone,
        },
        business: {
          name: business.name,
          address: this.formatBusinessAddress(business),
          phone: business.phone,
          email: business.email,
        },
        service: serviceData,
        links: {
          reschedule: `${baseUrl}/reschedule/${context.bookingId}`,
          cancel: `${baseUrl}/cancel/${context.bookingId}`,
          calendar: `${baseUrl}/calendar/${context.bookingId}.ics`,
          unsubscribe: `${baseUrl}/unsubscribe?email=${encodeURIComponent(context.customerEmail)}`,
          businessProfile: `${baseUrl}/business/${businessSlug}`,
          rebookLink: `${baseUrl}/business/${businessSlug}`,
        },
      };

      return emailData;
    } catch (error) {
      this.logger.error('Failed to build booking email data:', error);
      throw error;
    }
  }
}
