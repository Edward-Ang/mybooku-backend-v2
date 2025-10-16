import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { InAppNotificationService } from './in-app-notification.service';
import { CreateNotificationRequest, NotificationFilters } from './interfaces';
import { NotificationCleanupService } from './notification-cleanup.service';
import { InAppNotificationPreferences } from './entities';
import { NotificationType } from './enum';

interface AuthenticatedRequest {
  user: {
    userId: string;
    email: string;
    role: string;
    businessId?: string;
    parentAccountId?: string;
    isSubAccount?: boolean;
  };
}

interface GetNotificationsQueryDto {
  businessId: string;
  currentWeekOnly?: string;
  unreadOnly?: string;
  type?: NotificationType;
  limit?: string;
  offset?: string;
}

interface MarkAsReadDto {
  read: boolean;
}

interface MarkAllAsReadDto {
  businessId: string;
}

interface UpdatePreferencesDto {
  businessId: string;
  preferences: InAppNotificationPreferences;
}

@Controller('api/notifications')
@UseGuards(JwtAuthGuard)
export class InAppNotificationController {
  constructor(
    private readonly notificationService: InAppNotificationService,
    private readonly cleanupService: NotificationCleanupService,
  ) {}

  /**
   * GET /api/notifications - Get notifications with filtering
   */
  @Get()
  async getNotifications(
    @Query() query: GetNotificationsQueryDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const { businessId, currentWeekOnly, unreadOnly, type, limit, offset } =
      query;

    if (!businessId) {
      throw new BadRequestException('businessId query parameter is required');
    }

    const filters: NotificationFilters = {
      businessId,
      userId: req.user.userId,
      currentWeekOnly: currentWeekOnly === 'true',
      unreadOnly: unreadOnly === 'true',
      type,
      limit: limit ? parseInt(limit, 10) : undefined,
      offset: offset ? parseInt(offset, 10) : undefined,
    };

    return await this.notificationService.getNotifications(filters);
  }

  /**
   * GET /api/notifications/unread-count - Get unread notification count
   */
  @Get('unread-count')
  async getUnreadCount(
    @Query('businessId') businessId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    if (!businessId) {
      throw new BadRequestException('businessId query parameter is required');
    }

    const count = await this.notificationService.getUnreadCount(
      businessId,
      req.user.userId,
    );
    return { count };
  }

  /**
   * POST /api/notifications - Create a new notification
   */
  @Post()
  async createNotification(
    @Body() createRequest: CreateNotificationRequest,
    @Request() req: AuthenticatedRequest,
  ) {
    // If userId is not provided, use the authenticated user's ID
    if (!createRequest.userId) {
      createRequest.userId = req.user.userId;
    }

    return await this.notificationService.createNotification(createRequest);
  }

  /**
   * PATCH /api/notifications/:id/read - Mark notification as read
   */
  @Patch(':id/read')
  async markAsRead(
    @Param('id') notificationId: string,
    @Body() body: MarkAsReadDto,
    @Request() req: AuthenticatedRequest,
  ) {
    if (body.read) {
      await this.notificationService.markAsRead(
        notificationId,
        req.user.userId,
      );
    }
    return { success: true };
  }

  /**
   * PATCH /api/notifications/mark-all-read - Mark all notifications as read
   */
  @Patch('mark-all-read')
  async markAllAsRead(
    @Body() body: MarkAllAsReadDto,
    @Request() req: AuthenticatedRequest,
  ) {
    if (!body.businessId) {
      throw new BadRequestException('businessId is required');
    }

    await this.notificationService.markAllAsRead(
      body.businessId,
      req.user.userId,
    );
    return { success: true };
  }

  /**
   * DELETE /api/notifications/:id - Delete a notification
   */
  @Delete(':id')
  async deleteNotification(
    @Param('id') notificationId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    await this.notificationService.deleteNotification(
      notificationId,
      req.user.userId,
    );
    return { success: true };
  }

  /**
   * GET /api/notifications/preferences - Get user notification preferences
   */
  @Get('preferences')
  async getPreferences(
    @Query('businessId') businessId: string,
    @Request() req: AuthenticatedRequest,
  ) {
    if (!businessId) {
      throw new BadRequestException('businessId query parameter is required');
    }

    const preferences = await this.notificationService.getUserPreferences(
      businessId,
      req.user.userId,
    );
    return { preferences };
  }

  /**
   * PUT /api/notifications/preferences - Update user notification preferences
   */
  @Put('preferences')
  async updatePreferences(
    @Body() body: UpdatePreferencesDto,
    @Request() req: AuthenticatedRequest,
  ) {
    if (!body.businessId || !body.preferences) {
      throw new BadRequestException('businessId and preferences are required');
    }

    await this.notificationService.updateUserPreferences(
      body.businessId,
      req.user.userId,
      body.preferences,
    );
    return { success: true };
  }

  /**
   * GET /api/notifications/cleanup/preview - Preview cleanup statistics
   */
  @Get('cleanup/preview')
  async getCleanupPreview() {
    return await this.cleanupService.getCleanupPreview();
  }

  /**
   * GET /api/notifications/cleanup/stats - Get cleanup statistics
   */
  @Get('cleanup/stats')
  async getCleanupStats() {
    return await this.cleanupService.getCleanupStats();
  }

  /**
   * POST /api/notifications/cleanup - Manually trigger cleanup
   */
  @Post('cleanup')
  async manualCleanup() {
    const stats = await this.cleanupService.cleanupOldNotifications();
    return { success: true, stats };
  }

  /**
   * POST /api/notifications/cleanup/business/:businessId - Cleanup notifications for specific business
   */
  @Post('cleanup/business/:businessId')
  async cleanupBusinessNotifications(@Param('businessId') businessId: string) {
    const stats =
      await this.cleanupService.cleanupBusinessNotifications(businessId);
    return { success: true, stats };
  }
}
