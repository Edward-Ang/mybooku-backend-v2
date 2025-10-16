import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { GmailEmailService } from '../common/services/gmail-email.service';
import { SendTestEmailDto } from './dto/send-test-email.dto';

@Controller('notifications/email')
export class EmailController {
  constructor(private readonly gmailEmailService: GmailEmailService) {}

  @Post('test')
  @HttpCode(200)
  async sendTestEmail(@Body() body: SendTestEmailDto) {
    const { to, subject, text, html, type, name } = body;

    const payload = {
      to: { email: to, name },
      subject,
      text,
      html,
    };

    const id =
      type === 'marketing'
        ? await this.gmailEmailService.sendMarketingEmail(payload)
        : await this.gmailEmailService.sendTransactionalEmail(payload);

    return { id, status: 'sent', type: type || 'transactional' };
  }
}
