import { EmailTemplateService } from '../services/email-template.service';
import {
  GmailEmailService,
  SendEmailOptions,
} from '../services/gmail-email.service';
import {
  BookingEmailData,
  EMAIL_TEMPLATE_TYPES,
  EmailTemplateType,
} from '../interfaces/email-template.interface';

/**
 * Example usage of the EmailTemplateService with booking details template
 *
 * This file demonstrates how to:
 * 1. Create booking email data
 * 2. Render HTML template using Handlebars
 * 3. Send email via Gmail service
 * 4. Handle different booking statuses
 */

export class EmailTemplateUsageExample {
  constructor(
    private readonly emailTemplateService: EmailTemplateService,
    private readonly gmailService: GmailEmailService,
  ) {}

  /**
   * Example: Send booking confirmation email
   */
  async sendBookingConfirmationEmail(
    bookingData: BookingEmailData,
  ): Promise<string> {
    try {
      // Render the HTML template
      const htmlContent = await this.emailTemplateService.renderBookingDetails(
        bookingData,
        { validateData: true },
      );

      // Prepare email options
      const emailOptions: SendEmailOptions = {
        to: {
          name: bookingData.customer.name,
          email: bookingData.customer.email,
        },
        subject: `Booking Confirmed - ${bookingData.service.name}`,
        html: htmlContent,
        from: {
          name: bookingData.business.name,
          email: bookingData.business.email || 'noreply@bookapp.com',
        },
      };

      // Send the email
      const messageId =
        await this.gmailService.sendTransactionalEmail(emailOptions);

      console.log(`Booking confirmation email sent with ID: ${messageId}`);
      return messageId;
    } catch (error) {
      console.error('Failed to send booking confirmation email:', error);
      throw error;
    }
  }

  /**
   * Example: Send booking reminder email
   */
  async sendBookingReminderEmail(
    bookingData: BookingEmailData,
  ): Promise<string> {
    try {
      // Modify data for reminder context
      const reminderData = {
        ...bookingData,
        isReminder: true,
      };

      const htmlContent =
        await this.emailTemplateService.renderBookingDetails(reminderData);

      const emailOptions: SendEmailOptions = {
        to: {
          name: bookingData.customer.name,
          email: bookingData.customer.email,
        },
        subject: `Reminder: Upcoming appointment - ${bookingData.service.name}`,
        html: htmlContent,
        from: {
          name: bookingData.business.name,
          email: bookingData.business.email || 'noreply@bookapp.com',
        },
      };

      return await this.gmailService.sendTransactionalEmail(emailOptions);
    } catch (error) {
      console.error('Failed to send booking reminder email:', error);
      throw error;
    }
  }

  /**
   * Example: Create sample booking data for different scenarios
   */
  createSampleBookingData(
    scenario: 'confirmed' | 'pending' | 'cancelled' = 'confirmed',
  ): BookingEmailData {
    const baseData = this.emailTemplateService.createSampleBookingData();

    switch (scenario) {
      case 'pending':
        return {
          ...baseData,
          booking: {
            ...baseData.booking,
            status: 'pending',
          },
        };

      case 'cancelled':
        return {
          ...baseData,
          booking: {
            ...baseData.booking,
            status: 'cancelled',
            cancellationReason:
              'Customer requested cancellation due to scheduling conflict.',
          },
        };

      case 'confirmed':
      default:
        return {
          ...baseData,
          booking: {
            ...baseData.booking,
            status: 'approved',
          },
        };
    }
  }

  /**
   * Example: Batch send emails for multiple bookings
   */
  async sendBatchBookingEmails(
    bookingsData: BookingEmailData[],
  ): Promise<string[]> {
    const results: string[] = [];

    for (const bookingData of bookingsData) {
      try {
        const messageId = await this.sendBookingConfirmationEmail(bookingData);
        results.push(messageId);
      } catch (error) {
        console.error(
          `Failed to send email for booking ${bookingData.booking.id}:`,
          error,
        );
        results.push(''); // Add empty string for failed sends
      }
    }

    return results;
  }

  /**
   * Example: Test template rendering without sending email
   */
  async testTemplateRendering(): Promise<void> {
    try {
      // Test different scenarios
      const scenarios = ['confirmed', 'pending', 'cancelled'] as const;

      for (const scenario of scenarios) {
        console.log(`\n--- Testing ${scenario} booking template ---`);

        const sampleData = this.createSampleBookingData(scenario);

        // Validate data
        const validation =
          this.emailTemplateService.validateBookingEmailData(sampleData);
        console.log(
          'Data validation:',
          validation.isValid ? 'PASSED' : 'FAILED',
        );

        if (!validation.isValid) {
          console.log('Validation errors:', validation.errors);
          continue;
        }

        // Render template
        const html =
          await this.emailTemplateService.renderBookingDetails(sampleData);
        console.log(
          `Template rendered successfully. HTML length: ${html.length} characters`,
        );

        // Optionally save to file for preview
        // await fs.promises.writeFile(`./booking-${scenario}-preview.html`, html);
      }
    } catch (error) {
      console.error('Template testing failed:', error);
    }
  }

  /**
   * Example: Handle booking status changes
   */
  async handleBookingStatusChange(
    bookingId: string,
    oldStatus: string,
    newStatus: string,
    bookingData: BookingEmailData,
  ): Promise<void> {
    try {
      let emailSubject: string;
      let templateType: EmailTemplateType =
        EMAIL_TEMPLATE_TYPES.BOOKING_CONFIRMATION;

      // Update booking data with new status
      const updatedData = {
        ...bookingData,
        booking: {
          ...bookingData.booking,
          status: newStatus as any,
        },
      };

      // Determine email subject and template based on status change
      switch (newStatus) {
        case 'approved':
          emailSubject = `Booking Confirmed - ${bookingData.service.name}`;
          templateType = EMAIL_TEMPLATE_TYPES.BOOKING_CONFIRMATION;
          break;
        case 'cancelled':
          emailSubject = `Booking Cancelled - ${bookingData.service.name}`;
          templateType = EMAIL_TEMPLATE_TYPES.BOOKING_CANCELLATION;
          break;
        case 'pending':
          emailSubject = `Booking Under Review - ${bookingData.service.name}`;
          break;
        default:
          emailSubject = `Booking Update - ${bookingData.service.name}`;
      }

      // Render and send email
      const htmlContent =
        await this.emailTemplateService.renderBookingDetails(updatedData);

      const emailOptions: SendEmailOptions = {
        to: {
          name: bookingData.customer.name,
          email: bookingData.customer.email,
        },
        subject: emailSubject,
        html: htmlContent,
        from: {
          name: bookingData.business.name,
          email: bookingData.business.email || 'noreply@bookapp.com',
        },
      };

      await this.gmailService.sendTransactionalEmail(emailOptions);

      console.log(
        `Status change email sent for booking ${bookingId}: ${oldStatus} -> ${newStatus}`,
      );
    } catch (error) {
      console.error(
        `Failed to send status change email for booking ${bookingId}:`,
        error,
      );
      throw error;
    }
  }
}

// Usage example in a service or controller:
/*
export class BookingEmailService {
  constructor(
    private readonly emailTemplateService: EmailTemplateService,
    private readonly gmailService: GmailEmailService
  ) {}

  async sendBookingConfirmation(bookingId: string): Promise<void> {
    const example = new EmailTemplateUsageExample(
      this.emailTemplateService,
      this.gmailService
    );

    // Get booking data from database
    const bookingData = await this.getBookingEmailData(bookingId);

    // Send confirmation email
    await example.sendBookingConfirmationEmail(bookingData);
  }

  private async getBookingEmailData(bookingId: string): Promise<BookingEmailData> {
    // Implementation to fetch booking data from database
    // and transform it to BookingEmailData format
    return {} as BookingEmailData;
  }
}
*/
