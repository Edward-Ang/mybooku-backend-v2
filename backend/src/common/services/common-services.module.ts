import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TimeZoneService } from './timezone.service';
import { TimeZoneCoreService } from './timezone-core.service';
import { TimeZoneErrorHandlerService } from './timezone-error-handler.service';
import { TimeZoneLoggingService } from './timezone-logging.service';
import { TimeZoneCacheService } from './timezone-cache.service';
import { Business } from '../../business/entities/business.entity';
import { User } from '../../users/entities/user.entity';
import { GmailEmailService } from './gmail-email.service';
import { EmailTemplateService } from './email-template.service';
import { R2Service } from './r2.service';

@Module({
  imports: [TypeOrmModule.forFeature([Business, User])],
  providers: [
    TimeZoneCoreService,
    TimeZoneErrorHandlerService,
    TimeZoneLoggingService,
    TimeZoneCacheService,
    TimeZoneService,
    GmailEmailService,
    EmailTemplateService,
    R2Service,
  ],
  exports: [
    TimeZoneCoreService,
    TimeZoneErrorHandlerService,
    TimeZoneLoggingService,
    TimeZoneCacheService,
    TimeZoneService,
    GmailEmailService,
    EmailTemplateService,
    R2Service,
  ],
})
export class CommonServicesModule {}
