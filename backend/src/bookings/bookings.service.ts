import { Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { Booking } from './entities/booking.entity';
import { CreateBookingDto } from './dto/create-booking.dto';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { UpdateBookingStatusDto } from './dto/update-booking-status.dto';
import { BusinessService } from '../business/business.service';
import { BookingStatus } from './enum/booking.enum';
import { HourlyBookingGroupDto } from './dto/hourly-group-response.dto';
import { TimeZoneService } from '../common/services/timezone.service';
import { BookingNotificationService } from '../notifications/booking-notification.service';
import { BookingEmailService } from '../notifications/booking-email.service';
import { NotificationType } from '../notifications/enum';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { LimitType } from '../subscriptions/enum';
import { RedisService } from '../redis/redis.service';
import { ConflictException } from '@nestjs/common';
import { BookingQueue } from '../bull/queues/booking.queue';

@Injectable()
export class BookingsService {
  private readonly logger = new Logger(BookingsService.name);

  constructor(
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    private readonly businessService: BusinessService,
    private readonly timeZoneService: TimeZoneService,
    private readonly notificationService: BookingNotificationService,
    private readonly bookingEmailService: BookingEmailService,
    private readonly subscriptionsService: SubscriptionsService,
    private readonly redisService: RedisService,
    private readonly bookingQueue: BookingQueue,
  ) {}

  async create(createBookingDto: CreateBookingDto) {
    // Ensure timezone metadata is captured
    if (!createBookingDto.businessTimeZone && createBookingDto.businessId) {
      createBookingDto.businessTimeZone =
        await this.timeZoneService.getBusinessTimeZone(
          createBookingDto.businessId,
        );
    }

    const booking = this.bookingRepository.create(createBookingDto);
    return this.bookingRepository.save(booking);
  }

  async createPublicBooking(
    slug: string,
    createBookingDto: CreateBookingDto,
    userTimeZone?: string,
  ) {
    const business = await this.businessService.findBySlug(slug);
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    // Check if business owner has reached their monthly booking limit
    const limitCheck = await this.subscriptionsService.enforceLimit(
      business.ownerId,
      LimitType.BOOKINGS_PER_MONTH,
      business.id,
      1,
    );

    if (!limitCheck.allowed) {
      throw new BadRequestException(
        limitCheck.message || 'Business has reached its monthly booking limit. Please try again next month.',
      );
    }

    const now = new Date();
    const nextHour = new Date(now);
    nextHour.setHours(now.getHours() + 1, 0, 0, 0);

    const startTime = new Date(createBookingDto.startTime);
    const endTime = new Date(createBookingDto.endTime);

    if (startTime < nextHour) {
      throw new BadRequestException(
        `Bookings must start from ${nextHour.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} onwards`,
      );
    }

    if (endTime <= startTime) {
      throw new BadRequestException('End time must be after start time');
    }

    if (endTime <= now) {
      throw new BadRequestException('End time must be in the future');
    }

    // Prevent cross-midnight bookings - booking must start and end on the same day
    const startDay = new Date(startTime);
    startDay.setHours(0, 0, 0, 0);
    const endDay = new Date(endTime);
    endDay.setHours(0, 0, 0, 0);

    if (endDay.getTime() > startDay.getTime()) {
      throw new BadRequestException('Cross-midnight bookings are not allowed. Booking must start and end on the same day.');
    }

    // Check business capacity limit using Redis (more efficient than DB query)
    if (business.maxConcurrentBookings) {
      // Acquire lock for the capacity check and booking creation
      const lockKey = `booking:lock:${business.id}`;
      const lock = await this.redisService.acquireLock(lockKey, 5000);

      if (!lock) {
        throw new ConflictException(
          'Too many concurrent booking requests. Please try again in a moment.',
        );
      }

      try {
        // Get current concurrent bookings count from Redis
        const concurrentCount = await this.redisService.getConcurrentBookingsCount(
          business.id,
          startTime,
          endTime,
        );

        this.logger.debug(
          `Concurrent bookings for business ${business.id}: ${concurrentCount}/${business.maxConcurrentBookings}`,
        );

        if (concurrentCount >= business.maxConcurrentBookings) {
          throw new BadRequestException(
            `Business capacity reached. Maximum ${business.maxConcurrentBookings} concurrent bookings allowed.`,
          );
        }

        createBookingDto.businessId = business.id;

        // Capture timezone metadata for the booking
        createBookingDto.businessTimeZone = business.timeZone || 'UTC';
        if (userTimeZone && this.timeZoneService.validateTimeZone(userTimeZone)) {
          createBookingDto.userTimeZone = userTimeZone;
        }

        const booking = this.bookingRepository.create(createBookingDto);
        this.logger.log('🔍 Before save - booking number: ' + booking.bookingNumber);
        await this.bookingRepository.save(booking);
        this.logger.log('💾 After save - booking number: ' + booking.bookingNumber);

        // Add to Redis concurrent tracking
        await this.redisService.addConcurrentBooking(
          business.id,
          booking.id,
          startTime,
          endTime,
        );

        // Reload the booking from database to ensure we have the generated bookingNumber
        const bookingWithService = await this.bookingRepository.findOne({
          where: { id: booking.id },
          relations: ['service'],
        });

        if (!bookingWithService) {
          throw new Error('Failed to reload booking after creation');
        }

        this.logger.log('🔄 After reload - booking number: ' + bookingWithService.bookingNumber);

        // Transform booking with timezone information
        const bookingWithTimeZone = await this.transformBookingWithTimeZone(
          bookingWithService,
        );

        // Send confirmation email to customer (outside of lock)
        this.sendBookingConfirmationEmailAsync(bookingWithService, business);

        // Send in-app notification for new booking (outside of lock)
        this.sendBookingNotificationAsync(bookingWithService);

        return bookingWithTimeZone;
      } finally {
        // Always release the lock
        await this.redisService.releaseLock(lockKey, lock);
      }
    } else {
      // No capacity limit, proceed without Redis tracking
      createBookingDto.businessId = business.id;

      // Capture timezone metadata for the booking
      createBookingDto.businessTimeZone = business.timeZone || 'UTC';
      if (userTimeZone && this.timeZoneService.validateTimeZone(userTimeZone)) {
        createBookingDto.userTimeZone = userTimeZone;
      }

      const booking = this.bookingRepository.create(createBookingDto);
      this.logger.log('🔍 Before save - booking number: ' + booking.bookingNumber);
      await this.bookingRepository.save(booking);
      this.logger.log('💾 After save - booking number: ' + booking.bookingNumber);

      // Reload the booking from database to ensure we have the generated bookingNumber
      const bookingWithService = await this.bookingRepository.findOne({
        where: { id: booking.id },
        relations: ['service'],
      });

      if (!bookingWithService) {
        throw new Error('Failed to reload booking after creation');
      }

      this.logger.log('🔄 After reload - booking number: ' + bookingWithService.bookingNumber);

      // Transform booking with timezone information
      const bookingWithTimeZone = await this.transformBookingWithTimeZone(
        bookingWithService,
      );

      // Send confirmation email to customer
      this.sendBookingConfirmationEmailAsync(bookingWithService, business);

      // Send in-app notification for new booking
      this.sendBookingNotificationAsync(bookingWithService);

      return bookingWithTimeZone;
    }
  }

  private async sendBookingConfirmationEmailAsync(
    bookingWithService: Booking,
    business: any,
  ) {
    // Queue confirmation email and notification via BullMQ
    try {
      this.logger.log('📧 Queueing booking confirmation for: ' + bookingWithService.bookingNumber);

      const emailContext = {
        bookingId: bookingWithService.id,
        businessId: bookingWithService.businessId,
        customerId: bookingWithService.userId,
        serviceId: bookingWithService.serviceId,
        customerName: bookingWithService.customerName,
        customerEmail: bookingWithService.customerEmail,
        customerPhone: bookingWithService.customerPhone,
        serviceName: bookingWithService.service?.name || 'Service',
        startTime: bookingWithService.startTime,
        endTime: bookingWithService.endTime,
        timezone: bookingWithService.businessTimeZone || business.timeZone || 'UTC',
        bookingReference:
          bookingWithService.bookingNumber || bookingWithService.id.slice(-8).toUpperCase(),
        bookingNumber: bookingWithService.bookingNumber || bookingWithService.id.slice(-8).toUpperCase(),
        status: 'approved' as any,
        price: bookingWithService.service?.price || undefined,
        duration: bookingWithService.service?.durationMin,
      };

      const eventData = {
        bookingId: bookingWithService.id,
        businessId: bookingWithService.businessId,
        customerId: bookingWithService.userId,
        customerName: bookingWithService.customerName,
        serviceName: bookingWithService.service?.name,
        appointmentTime: bookingWithService.startTime.toLocaleString(),
        bookingReference:
          bookingWithService.bookingNumber ||
          bookingWithService.id.slice(-8).toUpperCase(),
      };

      await this.bookingQueue.processBookingConfirmation(emailContext, eventData, 7);
    } catch (error) {
      console.error('Failed to queue booking confirmation:', error);
      // Don't fail the booking creation if queueing fails
    }
  }

  private async sendBookingNotificationAsync(bookingWithService: Booking) {
    // This method is now handled by sendBookingConfirmationEmailAsync via queue
    // Keeping it for backward compatibility, but it does nothing
    this.logger.debug('sendBookingNotificationAsync called - handled by queue');
  }

  async findAll() {
    return this.bookingRepository.find();
  }

  async findOne(id: string) {
    return this.findBookingById(id);
  }

  async findByBusinessId(businessId: string) {
    return this.bookingRepository.find({
      where: { businessId },
      order: { createdAt: 'DESC' },
    });
  }

  async searchBookings(
    businessId: string,
    searchTerm?: string,
    status?: string,
    page = 1,
    limit = 50,
  ) {
    const queryBuilder = this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service')
      .leftJoinAndSelect('booking.user', 'user')
      .where('booking.businessId = :businessId', { businessId });

    // Add search functionality
    if (searchTerm && searchTerm.trim()) {
      const search = `%${searchTerm.trim().toLowerCase()}%`;
      queryBuilder.andWhere(
        `(
                    LOWER(booking.customerName) LIKE :search OR
                    LOWER(booking.customerEmail) LIKE :search OR
                    LOWER(booking.customerPhone) LIKE :search OR
                    LOWER(booking.bookingNumber) LIKE :search
                )`,
        { search },
      );
    }

    // Add status filter
    if (status && status !== 'all') {
      queryBuilder.andWhere('booking.status = :status', { status });
    }

    // Add pagination and ordering
    const bookings = await queryBuilder
      .orderBy('booking.createdAt', 'DESC')
      .limit(limit)
      .offset((page - 1) * limit)
      .getMany();

    // Get total count for pagination
    const totalCount = await queryBuilder.getCount();

    return {
      bookings,
      pagination: {
        page,
        limit,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    };
  }

  async findByBusinessSlug(businessSlug: string) {
    const business = await this.businessService.findBySlug(businessSlug);
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    return this.bookingRepository.find({
      where: { businessId: business.id },
      order: { createdAt: 'DESC' },
    });
  }

  async updateStatus(
    id: string,
    updateBookingStatusDto: UpdateBookingStatusDto,
  ) {
    const booking = await this.bookingRepository.findOne({
      where: { id },
      relations: ['service'],
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    const oldStatus = booking.status;
    booking.status = updateBookingStatusDto.status;

    const updatedBooking = await this.bookingRepository.save(booking);

    // Queue notification for status update
    if (oldStatus !== booking.status) {
      try {
        const eventData = {
          bookingId: updatedBooking.id,
          businessId: updatedBooking.businessId,
          customerId: updatedBooking.userId,
          customerName: updatedBooking.customerName,
          serviceName: booking.service?.name,
          appointmentTime: updatedBooking.startTime.toLocaleString(),
          bookingReference:
            updatedBooking.bookingNumber ||
            updatedBooking.id.slice(-8).toUpperCase(),
          oldStatus,
          newStatus: updatedBooking.status,
        };

        await this.bookingQueue.sendBookingNotification(
          eventData,
          NotificationType.BOOKING_UPDATED,
          6,
        );
      } catch (error) {
        console.error(
          'Failed to queue booking status update notification:',
          error,
        );
        // Don't fail the status update if queueing fails
      }
    }

    // If status changed, we might need to invalidate cache
    // This would be implemented with a proper cache service in production

    return updatedBooking;
  }

  async remove(id: string) {
    const booking = await this.findBookingById(id);
    return this.bookingRepository.remove(booking);
  }

  async findTodaysUpcoming(businessId: string): Promise<Booking[]> {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    // Use query builder for more efficient query with proper index usage
    return this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service')
      .leftJoinAndSelect('booking.user', 'user')
      .where('booking.businessId = :businessId', { businessId })
      .andWhere('booking.startTime >= :startOfToday', { startOfToday })
      .andWhere('booking.startTime <= :endOfToday', { endOfToday })
      .andWhere('booking.endTime > :now', { now })
      .orderBy('booking.startTime', 'ASC')
      .getMany();
  }

  async findFutureBookings(
    businessId: string,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    limit = 100,
    userTimeZone?: string,
  ): Promise<Booking[]> {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    // Default to 7 days from tomorrow if no date range provided
    const queryStartDate = startDate || tomorrow;
    const queryEndDate =
      endDate || new Date(tomorrow.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Use query builder for better performance with indexes
    return this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service')
      .leftJoinAndSelect('booking.user', 'user')
      .where('booking.businessId = :businessId', { businessId })
      .andWhere('booking.startTime >= :startDate', {
        startDate: queryStartDate,
      })
      .andWhere('booking.startTime <= :endDate', { endDate: queryEndDate })
      .orderBy('booking.startTime', 'ASC')
      .limit(limit)
      .offset((page - 1) * limit)
      .getMany();
  }

  async findPastBookings(
    businessId: string,
    startDate?: Date,
    endDate?: Date,
    page = 1,
    limit = 100,
    userTimeZone?: string,
    userId?: string,
  ): Promise<Booking[]> {
    const now = new Date();

    // Default to 7 days ago if no date range provided
    let defaultStartDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Apply booking history days limit if userId is provided
    if (userId) {
      try {
        const subscription =
          await this.subscriptionsService.getCurrentSubscription(userId);
        if (subscription) {
          const historyLimit = subscription.plan.limits?.find(
            (limit) => limit.limitType === LimitType.BOOKING_HISTORY_DAYS,
          );

          if (
            historyLimit &&
            historyLimit.limitValue !== null &&
            historyLimit.limitValue !== undefined
          ) {
            const limitedStartDate = new Date(
              now.getTime() - historyLimit.limitValue * 24 * 60 * 60 * 1000,
            );
            // Use the more restrictive date (either user's request or subscription limit)
            if (!startDate || limitedStartDate > startDate) {
              defaultStartDate = limitedStartDate;
            }
          }
        }
      } catch (error) {
        console.error('Error checking booking history limit:', error);
        // Continue with default limit if subscription check fails
      }
    }

    const queryStartDate = startDate || defaultStartDate;
    const queryEndDate = endDate || now;

    // Use query builder for optimized past bookings query
    return this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service')
      .leftJoinAndSelect('booking.user', 'user')
      .where('booking.businessId = :businessId', { businessId })
      .andWhere('booking.startTime >= :startDate', {
        startDate: queryStartDate,
      })
      .andWhere('booking.startTime <= :endDate', { endDate: queryEndDate })
      .andWhere('booking.endTime <= :now', { now })
      .orderBy('booking.startTime', 'DESC') // Most recent first for past bookings
      .limit(limit)
      .offset((page - 1) * limit)
      .getMany();
  }

  async getTodaysUpcomingCount(businessId: string): Promise<number> {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date(now);
    endOfToday.setHours(23, 59, 59, 999);

    // Use query builder for optimized count query
    return this.bookingRepository
      .createQueryBuilder('booking')
      .where('booking.businessId = :businessId', { businessId })
      .andWhere('booking.startTime >= :startOfToday', { startOfToday })
      .andWhere('booking.startTime <= :endOfToday', { endOfToday })
      .andWhere('booking.endTime > :now', { now })
      .getCount();
  }

  async getBookingStats(businessId: string): Promise<{
    totalBookings: number;
    todayUpcoming: number;
    thisWeekFuture: number;
    thisMonthPast: number;
  }> {
    // Get business timezone for proper date calculations
    const businessTimeZone =
      await this.timeZoneService.getBusinessTimeZone(businessId);

    // Get current time in business timezone
    const now = new Date();
    const businessNow = this.timeZoneService.convertFromUTC(
      now,
      businessTimeZone,
    );

    // Calculate date ranges in business timezone
    const startOfToday = new Date(businessNow);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(businessNow);
    endOfToday.setHours(23, 59, 59, 999);

    const oneWeekFromNow = new Date(
      businessNow.getTime() + 7 * 24 * 60 * 60 * 1000,
    );
    const oneMonthAgo = new Date(
      businessNow.getTime() - 30 * 24 * 60 * 60 * 1000,
    );

    // Convert to UTC for database queries
    const startOfTodayUTC = this.timeZoneService.convertToUTC(
      startOfToday,
      businessTimeZone,
    );
    const endOfTodayUTC = this.timeZoneService.convertToUTC(
      endOfToday,
      businessTimeZone,
    );
    const oneWeekFromNowUTC = this.timeZoneService.convertToUTC(
      oneWeekFromNow,
      businessTimeZone,
    );
    const oneMonthAgoUTC = this.timeZoneService.convertToUTC(
      oneMonthAgo,
      businessTimeZone,
    );

    const [totalBookings, todayUpcoming, thisWeekFuture, thisMonthPast] =
      await Promise.all([
        this.bookingRepository
          .createQueryBuilder('booking')
          .where('booking.businessId = :businessId', { businessId })
          .getCount(),

        this.bookingRepository
          .createQueryBuilder('booking')
          .where('booking.businessId = :businessId', { businessId })
          .andWhere('booking.startTime >= :startOfToday', {
            startOfToday: startOfTodayUTC,
          })
          .andWhere('booking.startTime <= :endOfToday', {
            endOfToday: endOfTodayUTC,
          })
          .andWhere('booking.endTime > :now', { now })
          .getCount(),

        this.bookingRepository
          .createQueryBuilder('booking')
          .where('booking.businessId = :businessId', { businessId })
          .andWhere('booking.startTime > :now', { now })
          .andWhere('booking.startTime <= :oneWeekFromNow', {
            oneWeekFromNow: oneWeekFromNowUTC,
          })
          .getCount(),

        this.bookingRepository
          .createQueryBuilder('booking')
          .where('booking.businessId = :businessId', { businessId })
          .andWhere('booking.startTime >= :oneMonthAgo', {
            oneMonthAgo: oneMonthAgoUTC,
          })
          .andWhere('booking.endTime <= :now', { now })
          .getCount(),
      ]);

    return {
      totalBookings,
      todayUpcoming,
      thisWeekFuture,
      thisMonthPast,
    };
  }

  async findTodaysByStatus(
    businessId: string,
    status?: BookingStatus,
  ): Promise<Booking[]> {
    // Get business timezone to determine "today" correctly
    const businessTimeZone =
      await this.timeZoneService.getBusinessTimeZone(businessId);

    // Get current time in business timezone
    const now = new Date();
    const businessNow = this.timeZoneService.convertFromUTC(
      now,
      businessTimeZone,
    );

    // Calculate start and end of today in business timezone
    const startOfToday = new Date(businessNow);
    startOfToday.setHours(0, 0, 0, 0);

    const endOfToday = new Date(businessNow);
    endOfToday.setHours(23, 59, 59, 999);

    // Convert back to UTC for database query
    const startOfTodayUTC = this.timeZoneService.convertToUTC(
      startOfToday,
      businessTimeZone,
    );
    const endOfTodayUTC = this.timeZoneService.convertToUTC(
      endOfToday,
      businessTimeZone,
    );

    const queryBuilder = this.bookingRepository
      .createQueryBuilder('booking')
      .leftJoinAndSelect('booking.service', 'service')
      .leftJoinAndSelect('booking.user', 'user')
      .where('booking.businessId = :businessId', { businessId })
      .andWhere('booking.startTime >= :startOfToday', {
        startOfToday: startOfTodayUTC,
      })
      .andWhere('booking.startTime <= :endOfToday', {
        endOfToday: endOfTodayUTC,
      })
      .andWhere('booking.endTime > :now', { now });

    if (status) {
      queryBuilder.andWhere('booking.status = :status', { status });
    }

    return queryBuilder.orderBy('booking.startTime', 'ASC').getMany();
  }

  async groupTodaysBookingsByHour(
    businessId: string,
  ): Promise<HourlyBookingGroupDto[]> {
    const todaysBookings = await this.findTodaysUpcoming(businessId);

    const hourlyGroups = new Map<number, Booking[]>();

    todaysBookings.forEach((booking) => {
      const hour = booking.startTime.getHours();
      if (!hourlyGroups.has(hour)) {
        hourlyGroups.set(hour, []);
      }
      hourlyGroups.get(hour)!.push(booking);
    });

    const result: HourlyBookingGroupDto[] = [];

    for (const [hour, bookings] of hourlyGroups.entries()) {
      result.push({
        hour,
        displayHour: `${hour.toString().padStart(2, '0')}:00`,
        bookingCount: bookings.length,
        bookings: bookings.sort(
          (a, b) => a.startTime.getTime() - b.startTime.getTime(),
        ),
      });
    }

    return result.sort((a, b) => a.hour - b.hour);
  }

  async validateCancellationEligibility(
    bookingId: string,
    userId: string,
  ): Promise<{
    canCancel: boolean;
    hoursRemaining: number;
    message?: string;
  }> {
    const booking = await this.bookingRepository.findOne({
      where: { id: bookingId },
      relations: ['user'],
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // For business cancellation, check if user has access to the business
    // This should be validated by checking if the user is the business owner or has manager/staff access
    // For now, we'll allow any authenticated user to cancel (business authorization handled by middleware/guards)

    // Check if booking is already cancelled
    if (booking.status === BookingStatus.CANCELLED) {
      return {
        canCancel: false,
        hoursRemaining: 0,
        message: 'Booking is already cancelled',
      };
    }

    // Check if booking is in the past
    const now = new Date();
    if (booking.startTime <= now) {
      return {
        canCancel: false,
        hoursRemaining: 0,
        message: 'Cannot cancel past bookings',
      };
    }

    // Calculate hours remaining
    const millisecondsRemaining = booking.startTime.getTime() - now.getTime();
    const hoursRemaining = millisecondsRemaining / (1000 * 60 * 60);

    // For business cancellation, we can be more flexible with the 1-hour rule
    // But still enforce it for consistency
    if (hoursRemaining < 1) {
      return {
        canCancel: false,
        hoursRemaining,
        message:
          'Cannot cancel booking: Less than 1 hour remaining before scheduled time',
      };
    }

    return {
      canCancel: true,
      hoursRemaining,
      message: `${hoursRemaining.toFixed(1)} hours remaining until booking start`,
    };
  }

  async cancelBookingEmergency(
    bookingId: string,
    userId: string,
    reason?: string,
  ): Promise<{
    success: boolean;
    message: string;
    updatedBooking?: Booking;
  }> {
    // Validate cancellation eligibility
    const eligibility = await this.validateCancellationEligibility(
      bookingId,
      userId,
    );

    if (!eligibility.canCancel) {
      return {
        success: false,
        message: eligibility.message || 'Cancellation not allowed',
      };
    }

    // Update booking status
    const booking = await this.bookingRepository.findOne({
      where: { id: bookingId },
      relations: ['service'],
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    booking.status = BookingStatus.CANCELLED;

    // Log the cancellation reason if provided
    if (reason) {
      console.log(
        `Booking ${bookingId} cancelled by user ${userId}. Reason: ${reason}`,
      );
    }

    const updatedBooking = await this.bookingRepository.save(booking);

    // Remove from Redis concurrent tracking
    try {
      await this.redisService.removeConcurrentBooking(booking.businessId, bookingId);
      this.logger.debug(`Removed cancelled booking ${bookingId} from Redis tracking`);
    } catch (error) {
      this.logger.error('Failed to remove booking from Redis tracking:', error);
      // Don't fail the cancellation if Redis cleanup fails
    }

    // Queue cancellation email and notification via BullMQ
    try {
      console.log('Queueing cancellation for booking:', updatedBooking.bookingNumber);

      const emailContext = {
        bookingId: updatedBooking.id,
        businessId: updatedBooking.businessId,
        customerId: updatedBooking.userId,
        serviceId: updatedBooking.serviceId,
        customerName: updatedBooking.customerName,
        customerEmail: updatedBooking.customerEmail,
        customerPhone: updatedBooking.customerPhone,
        serviceName: booking.service?.name || 'Service',
        startTime: updatedBooking.startTime,
        endTime: updatedBooking.endTime,
        timezone: updatedBooking.businessTimeZone,
        bookingReference:
          updatedBooking.bookingNumber ||
          updatedBooking.id.slice(-8).toUpperCase(),
        bookingNumber: updatedBooking.bookingNumber || updatedBooking.id.slice(-8).toUpperCase(),
        status: 'cancelled' as any,
        cancellationReason: reason,
        price: booking.service?.price || undefined,
        duration: booking.service?.durationMin,
      };

      const eventData = {
        bookingId: updatedBooking.id,
        businessId: updatedBooking.businessId,
        customerId: updatedBooking.userId,
        customerName: updatedBooking.customerName,
        serviceName: booking.service?.name,
        appointmentTime: updatedBooking.startTime.toLocaleString(),
        bookingReference:
          updatedBooking.bookingNumber ||
          updatedBooking.id.slice(-8).toUpperCase(),
        cancellationReason: reason,
      };

      await this.bookingQueue.processBookingCancellation(emailContext, eventData, 7);
    } catch (error) {
      console.error('Failed to queue booking cancellation:', error);
      // Don't fail the cancellation if queueing fails
    }

    return {
      success: true,
      message: 'Booking cancelled successfully by business',
      updatedBooking,
    };
  }

  async transformBookingWithTimeZone(
    booking: Booking,
  ): Promise<import('./dto/booking-with-timezone.dto').BookingWithTimeZoneDto> {
    const businessTimeZone =
      booking.businessTimeZone ||
      (await this.timeZoneService.getBusinessTimeZone(booking.businessId));
    const userTimeZone = booking.userTimeZone;

    // Convert times to different timezones for display
    const businessStartTime = await this.timeZoneService.convertFromUTC(
      booking.startTime,
      businessTimeZone,
    );
    const businessEndTime = await this.timeZoneService.convertFromUTC(
      booking.endTime,
      businessTimeZone,
    );

    let userStartTime: Date | undefined;
    let userEndTime: Date | undefined;
    if (userTimeZone) {
      userStartTime = await this.timeZoneService.convertFromUTC(
        booking.startTime,
        userTimeZone,
      );
      userEndTime = await this.timeZoneService.convertFromUTC(
        booking.endTime,
        userTimeZone,
      );
    }

    // Get timezone information
    const businessTimeZoneInfo = {
      timeZone: businessTimeZone,
      abbreviation: this.timeZoneService.getTimeZoneAbbreviation(
        businessTimeZone,
        booking.startTime,
      ),
      offset: this.timeZoneService.getTimeZoneOffset(
        businessTimeZone,
        booking.startTime,
      ),
      isDST: this.timeZoneService.isDSTTransition(
        booking.startTime,
        businessTimeZone,
      ),
    };

    let userTimeZoneInfo;
    if (userTimeZone) {
      userTimeZoneInfo = {
        timeZone: userTimeZone,
        abbreviation: this.timeZoneService.getTimeZoneAbbreviation(
          userTimeZone,
          booking.startTime,
        ),
        offset: this.timeZoneService.getTimeZoneOffset(
          userTimeZone,
          booking.startTime,
        ),
        isDST: this.timeZoneService.isDSTTransition(
          booking.startTime,
          userTimeZone,
        ),
      };
    }

    return {
      ...booking,
      businessTimeZone,
      userTimeZone,
      displayTimes: {
        startTime: {
          utc: booking.startTime.toISOString(),
          local: businessStartTime.toISOString(),
          timeZone: businessTimeZone,
          abbreviation: businessTimeZoneInfo.abbreviation,
          formatted: businessStartTime.toLocaleString('en-US', {
            timeZone: businessTimeZone,
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }),
        },
        endTime: {
          utc: booking.endTime.toISOString(),
          local: businessEndTime.toISOString(),
          timeZone: businessTimeZone,
          abbreviation: businessTimeZoneInfo.abbreviation,
          formatted: businessEndTime.toLocaleString('en-US', {
            timeZone: businessTimeZone,
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }),
        },
        businessTime: {
          startTime: businessStartTime.toLocaleString('en-US', {
            timeZone: businessTimeZone,
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }),
          endTime: businessEndTime.toLocaleString('en-US', {
            timeZone: businessTimeZone,
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
          }),
          timeZone: businessTimeZone,
          abbreviation: businessTimeZoneInfo.abbreviation,
        },
        userTime:
          userStartTime && userEndTime && userTimeZone
            ? {
                startTime: userStartTime.toLocaleString('en-US', {
                  timeZone: userTimeZone,
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true,
                }),
                endTime: userEndTime.toLocaleString('en-US', {
                  timeZone: userTimeZone,
                  hour: 'numeric',
                  minute: '2-digit',
                  hour12: true,
                }),
                timeZone: userTimeZone,
                abbreviation: userTimeZoneInfo?.abbreviation || '',
              }
            : undefined,
      },
      timeZoneInfo: {
        business: businessTimeZoneInfo,
        user: userTimeZoneInfo,
        hasDifferentTimeZones: userTimeZone
          ? businessTimeZone !== userTimeZone
          : false,
      },
    };
  }

  private async findBookingById(id: string) {
    const booking = await this.bookingRepository.findOne({
      where: { id },
    });
    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    return booking;
  }
}
