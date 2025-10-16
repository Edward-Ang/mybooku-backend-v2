import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from '../services/entities/service.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { Availability } from '../availability/entities/availability.entity';
import { Business } from '../business/entities/business.entity';
import {
  TimeSlot,
  TimeSlotWithTimeZone,
  HourlySlotGroup,
  HourlySlotGroupWithTimeZone,
  SlotResponse,
  SlotResponseWithTimeZone,
} from './interfaces/time-slot.interface';
import { BookingStatus } from '../bookings/enum/booking.enum';
import { StaffCreateBookingDto } from './dto/staff-create-booking.dto';
import { TimeZoneService } from '../common/services/timezone.service';
import { TimeZoneLoggingService } from '../common/services/timezone-logging.service';
import { TimeZoneErrorContext } from '../common/services/timezone-error-handler.service';
import { BookingEmailService } from '../notifications/booking-email.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class ScheduleService {
  private readonly logger = new Logger(ScheduleService.name);

  constructor(
    @InjectRepository(Service)
    private readonly serviceRepository: Repository<Service>,
    @InjectRepository(Booking)
    private readonly bookingRepository: Repository<Booking>,
    @InjectRepository(Availability)
    private readonly availabilityRepository: Repository<Availability>,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
    private readonly timeZoneService: TimeZoneService,
    private readonly timeZoneLoggingService: TimeZoneLoggingService,
    private readonly bookingEmailService: BookingEmailService,
    private readonly redisService: RedisService,
  ) {}

  /**
   * Get all active services for a business
   * @param businessId - The business ID
   * @returns Promise<Service[]> - Array of active services
   */
  async getActiveServices(businessId: string): Promise<Service[]> {
    return this.serviceRepository.find({
      where: {
        businessId,
        isActive: true,
      },
      order: {
        name: 'ASC',
      },
    });
  }

  /**
   * Calculate all time slots (available and unavailable) for a service within a date range
   * @param businessId - The business ID
   * @param serviceId - The service ID
   * @param startDate - Start date for slot calculation
   * @param endDate - End date for slot calculation (optional, defaults to startDate)
   * @param filterPastSlots - Whether to filter out slots before current time (optional, defaults to false)
   * @returns Promise<SlotResponse> - Response containing available slots, unavailable slots, and hourly groups
   */
  async calculateAllSlots(
    businessId: string,
    serviceId: string,
    startDate: Date,
    endDate?: Date,
    filterPastSlots?: boolean,
  ): Promise<SlotResponse> {
    console.log('ScheduleService - calculateAllSlots:', {
      businessId,
      serviceId,
      requestedDate: startDate.toDateString(),
      filterPastSlots,
    });

    // Validate date range
    this.validateDateRange(startDate);
    if (endDate) {
      this.validateDateRange(endDate);
    }

    // Validate service exists and belongs to business
    const service = await this.serviceRepository.findOne({
      where: {
        id: serviceId,
        businessId,
        isActive: true,
      },
      relations: ['business'],
    });

    if (!service) {
      throw new NotFoundException('Service not found or inactive');
    }

    // Get business timezone for proper time calculations
    const businessTimezone =
      await this.timeZoneService.getBusinessTimeZone(businessId);

    // Default end date to start date if not provided
    const queryEndDate = endDate || startDate;

    // Get business availability for the date range
    const availability = await this.availabilityRepository.find({
      where: { businessId },
      order: { dayOfWeek: 'ASC' },
    });

    console.log('ScheduleService - Availability check:', {
      availabilityCount: availability.length,
      requestedDayOfWeek: startDate.getDay(),
      hasAvailabilityForDay: availability.some(
        (a) => a.dayOfWeek === startDate.getDay() && !a.isClosed,
      ),
    });

    // Get existing bookings for the date range
    // If business has maxConcurrentBookings, get ALL bookings (not just this service)
    const existingBookings = await this.getExistingBookings(
      businessId,
      service.business.maxConcurrentBookings ? null : serviceId, // null = all services
      startDate,
      queryEndDate,
    );

    // Generate all time slots (both available and unavailable)
    const allSlots = this.generateAllTimeSlots(
      service,
      availability,
      startDate,
      queryEndDate,
      existingBookings,
      filterPastSlots,
      businessTimezone,
    );

    // Categorize slots by availability
    const { available, unavailable } =
      this.categorizeSlotsByAvailability(allSlots);

    // Group slots by hour
    const hourlyGroups = this.groupSlotsByHour(allSlots);

    console.log('ScheduleService - Final result:', {
      requestedStartDate: startDate.toDateString(),
      requestedEndDate: queryEndDate.toDateString(),
      totalSlotsGenerated: allSlots.length,
      availableSlots: available.length,
      unavailableSlots: unavailable.length,
      hourlyGroups: hourlyGroups.length,
    });

    return {
      availableSlots: available,
      unavailableSlots: unavailable,
      hourlyGroups,
    };
  }

  /**
   * Calculate available time slots for a service within a date range
   * @param businessId - The business ID
   * @param serviceId - The service ID
   * @param startDate - Start date for slot calculation
   * @param endDate - End date for slot calculation (optional, defaults to startDate)
   * @param filterPastSlots - Whether to filter out slots before current time (optional, defaults to false)
   * @param userTimeZone - User's timezone for display purposes (optional)
   * @returns Promise<TimeSlot[]> - Array of available time slots
   */
  async calculateAvailableSlots(
    businessId: string,
    serviceId: string,
    startDate: Date,
    endDate?: Date,
    filterPastSlots?: boolean,
    userTimeZone?: string,
  ): Promise<TimeSlot[]> {
    console.log('ScheduleService - calculateAvailableSlots:', {
      businessId,
      serviceId,
      requestedDate: startDate.toDateString(),
      filterPastSlots,
      userTimeZone,
    });

    // Validate date range
    this.validateDateRange(startDate);
    if (endDate) {
      this.validateDateRange(endDate);
    }

    // Validate service exists and belongs to business
    const service = await this.serviceRepository.findOne({
      where: {
        id: serviceId,
        businessId,
        isActive: true,
      },
      relations: ['business'],
    });

    if (!service) {
      throw new NotFoundException('Service not found or inactive');
    }

    // Get business timezone for proper time calculations
    const businessTimezone =
      await this.timeZoneService.getBusinessTimeZone(businessId);

    // Default end date to start date if not provided
    const queryEndDate = endDate || startDate;

    // Get business availability for the date range
    const availability = await this.availabilityRepository.find({
      where: { businessId },
      order: { dayOfWeek: 'ASC' },
    });

    console.log('ScheduleService - Availability check:', {
      availabilityCount: availability.length,
      requestedDayOfWeek: startDate.getDay(),
      hasAvailabilityForDay: availability.some(
        (a) => a.dayOfWeek === startDate.getDay() && !a.isClosed,
      ),
    });

    // Get existing bookings for the date range
    // If business has maxConcurrentBookings, get ALL bookings (not just this service)
    const existingBookings = await this.getExistingBookings(
      businessId,
      service.business.maxConcurrentBookings ? null : serviceId, // null = all services
      startDate,
      queryEndDate,
    );

    // Generate time slots based on availability and service duration
    const timeSlots = this.generateTimeSlots(
      service,
      availability,
      startDate,
      queryEndDate,
      existingBookings,
      filterPastSlots,
      businessTimezone,
    );

    console.log('ScheduleService - Final result:', {
      requestedStartDate: startDate.toDateString(),
      requestedEndDate: queryEndDate.toDateString(),
      totalSlotsGenerated: timeSlots.length,
      slotsDateRange:
        timeSlots.length > 0
          ? {
              firstSlotDate: timeSlots[0].startTime.toDateString(),
              lastSlotDate:
                timeSlots[timeSlots.length - 1].startTime.toDateString(),
            }
          : 'No slots generated',
    });

    return timeSlots;
  }

  /**
   * Calculate available time slots with timezone context for display
   * Enhanced with comprehensive error handling and logging
   * @param businessId - The business ID
   * @param serviceId - The service ID
   * @param startDate - Start date for slot calculation
   * @param endDate - End date for slot calculation (optional, defaults to startDate)
   * @param filterPastSlots - Whether to filter out slots before current time (optional, defaults to false)
   * @param userTimeZone - User's timezone for display purposes (optional)
   * @returns Promise<TimeSlotWithTimeZone[]> - Array of available time slots with timezone context
   */
  async calculateAvailableSlotsWithTimeZone(
    businessId: string,
    serviceId: string,
    startDate: Date,
    endDate?: Date,
    filterPastSlots?: boolean,
    userTimeZone?: string,
  ): Promise<TimeSlotWithTimeZone[]> {
    const startTime = Date.now();
    const context: TimeZoneErrorContext = {
      operation: 'calculateAvailableSlotsWithTimeZone',
      businessId,
      originalTimeZone: userTimeZone,
      dateTime: startDate,
    };

    try {
      // Validate user timezone if provided
      if (userTimeZone) {
        const validationResult =
          this.timeZoneService.validateTimeZoneWithFallback(
            userTimeZone,
            context,
          );
        if (!validationResult.success) {
          this.timeZoneLoggingService.logValidationFailure(
            userTimeZone,
            context,
            'Invalid user timezone in slot calculation',
            'UTC',
          );
          userTimeZone = 'UTC'; // Use UTC as fallback
        }
      }

      // Get basic slots
      const slots = await this.calculateAvailableSlots(
        businessId,
        serviceId,
        startDate,
        endDate,
        filterPastSlots,
        userTimeZone,
      );

      // Get business timezone with error handling
      const businessTimeZone = await this.timeZoneService.getBusinessTimeZone(
        businessId,
        context,
      );

      // Convert slots to timezone-aware format
      const timeZoneAwareSlots = await this.convertSlotsToTimeZoneAware(
        slots,
        businessTimeZone,
        userTimeZone,
        context,
      );

      const duration = Date.now() - startTime;
      this.timeZoneLoggingService.logSuccess(
        'calculateAvailableSlotsWithTimeZone',
        context,
        `Successfully calculated ${timeZoneAwareSlots.length} timezone-aware slots`,
        {
          slotsCount: timeZoneAwareSlots.length,
          businessTimeZone,
          userTimeZone,
        },
        duration,
      );

      return timeZoneAwareSlots;
    } catch (error) {
      const duration = Date.now() - startTime;
      this.timeZoneLoggingService.logError(
        'calculateAvailableSlotsWithTimeZone',
        context,
        error as Error,
        duration,
      );

      // Fallback to basic slots without timezone context
      try {
        const basicSlots = await this.calculateAvailableSlots(
          businessId,
          serviceId,
          startDate,
          endDate,
          filterPastSlots,
        );

        // Convert to timezone-aware format with UTC fallback
        return this.convertSlotsToTimeZoneAware(
          basicSlots,
          'UTC',
          'UTC',
          context,
        );
      } catch (fallbackError) {
        this.logger.error('Failed to calculate slots even with fallback', {
          businessId,
          serviceId,
          error: fallbackError.message,
        });
        throw new BadRequestException(
          this.timeZoneService.createUserFriendlyErrorMessage(
            error as Error,
            context,
          ),
        );
      }
    }
  }

  /**
   * Calculate all time slots (available and unavailable) with timezone context
   * @param businessId - The business ID
   * @param serviceId - The service ID
   * @param startDate - Start date for slot calculation
   * @param endDate - End date for slot calculation (optional, defaults to startDate)
   * @param filterPastSlots - Whether to filter out slots before current time (optional, defaults to false)
   * @param userTimeZone - User's timezone for display purposes (optional)
   * @returns Promise<SlotResponseWithTimeZone> - Response containing slots with timezone context
   */
  async calculateAllSlotsWithTimeZone(
    businessId: string,
    serviceId: string,
    startDate: Date,
    endDate?: Date,
    filterPastSlots?: boolean,
    userTimeZone?: string,
  ): Promise<SlotResponseWithTimeZone> {
    // Get basic slot response
    const slotResponse = await this.calculateAllSlots(
      businessId,
      serviceId,
      startDate,
      endDate,
      filterPastSlots,
    );

    // Get business timezone
    const businessTimeZone =
      await this.timeZoneService.getBusinessTimeZone(businessId);

    // Convert to timezone-aware format
    const availableSlots = await this.convertSlotsToTimeZoneAware(
      slotResponse.availableSlots,
      businessTimeZone,
      userTimeZone,
    );

    const unavailableSlots = await this.convertSlotsToTimeZoneAware(
      slotResponse.unavailableSlots,
      businessTimeZone,
      userTimeZone,
    );

    const hourlyGroups = await this.convertHourlyGroupsToTimeZoneAware(
      slotResponse.hourlyGroups,
      businessTimeZone,
      userTimeZone,
    );

    return {
      availableSlots,
      unavailableSlots,
      hourlyGroups,
      businessTimeZone,
      userTimeZone,
    };
  }

  /**
   * Create a booking on behalf of a customer (staff functionality)
   * @param businessId - The business ID
   * @param bookingData - Staff booking creation data
   * @param userTimeZone - User's timezone for time interpretation (optional)
   * @returns Promise<Booking> - Created booking
   */
  async createStaffBooking(
    businessId: string,
    bookingData: StaffCreateBookingDto,
    userTimeZone?: string,
  ): Promise<Booking> {
    // Validate service exists and belongs to business
    const service = await this.serviceRepository.findOne({
      where: {
        id: bookingData.serviceId,
        businessId,
        isActive: true,
      },
      relations: ['business'],
    });

    if (!service) {
      throw new NotFoundException('Service not found or inactive');
    }

    // Parse the start time and handle timezone conversion if needed
    let startTime = new Date(bookingData.startTime);

    // If user timezone is provided and different from business timezone, convert to UTC
    if (userTimeZone) {
      try {
        // Validate the user timezone
        if (this.timeZoneService.validateTimeZone(userTimeZone)) {
          // Convert from user timezone to UTC for storage
          startTime = this.timeZoneService.convertToUTC(
            startTime,
            userTimeZone,
          );
        }
      } catch (error) {
        console.warn('Failed to convert timezone for booking creation:', error);
        // Continue with original time if conversion fails
      }
    }

    // Calculate end time based on service duration
    const endTime = new Date(
      startTime.getTime() + service.durationMin * 60 * 1000,
    );

    // Get business capacity (defaults to 1 in database)
    const businessCapacity = service.business.maxConcurrentBookings;

    // Check capacity availability
    const isSlotAvailable = await this.checkSlotCapacity(
      businessId,
      bookingData.serviceId,
      startTime,
      endTime,
      businessCapacity,
    );

    if (!isSlotAvailable) {
      throw new Error('Time slot is at full capacity');
    }

    // Get business timezone for metadata
    const businessTimeZone =
      await this.timeZoneService.getBusinessTimeZone(businessId);

    // Create the booking with timezone metadata
    const booking = this.bookingRepository.create({
      businessId,
      serviceId: bookingData.serviceId,
      userId: bookingData.userId,
      customerName: bookingData.customerName,
      customerEmail: bookingData.customerEmail,
      customerPhone: bookingData.customerPhone,
      startTime,
      endTime,
      userTimeZone:
        userTimeZone && this.timeZoneService.validateTimeZone(userTimeZone)
          ? userTimeZone
          : undefined,
      businessTimeZone,
      status: BookingStatus.APPROVED, // Staff bookings are automatically approved
    });

    await this.bookingRepository.save(booking);

    // Reload booking from database to get generated bookingNumber
    const savedBooking = await this.bookingRepository.findOne({
      where: { id: booking.id },
    });

    console.log(savedBooking?.bookingNumber);

    if (!savedBooking) {
      throw new Error('Failed to reload booking after creation');
    }

    // Send confirmation email to customer
    try {
      await this.bookingEmailService.sendBookingConfirmationEmail({
        bookingId: savedBooking.id,
        businessId: savedBooking.businessId,
        customerId: savedBooking.userId,
        serviceId: savedBooking.serviceId,
        customerName: savedBooking.customerName,
        customerEmail: savedBooking.customerEmail,
        customerPhone: savedBooking.customerPhone,
        serviceName: service.name,
        startTime: savedBooking.startTime,
        endTime: savedBooking.endTime,
        timezone: businessTimeZone,
        bookingReference: savedBooking.bookingNumber || savedBooking.id.slice(-8).toUpperCase(),
        bookingNumber: savedBooking.bookingNumber || savedBooking.id.slice(-8).toUpperCase(),
        status: 'approved',
        price: service.price || undefined,
        duration: service.durationMin,
      });
    } catch (error) {
      console.error('Failed to send staff booking confirmation email:', error);
      // Don't fail the booking creation if email fails
    }

    // Return booking with timezone information for confirmation
    return this.transformBookingWithTimeZone(
      savedBooking,
      businessTimeZone,
      userTimeZone,
    );
  }

  /**
   * Transform booking with timezone information for confirmation
   * @private
   */
  private async transformBookingWithTimeZone(
    booking: Booking,
    businessTimeZone: string,
    userTimeZone?: string,
  ): Promise<any> {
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

  /**
   * Convert regular time slots to timezone-aware format with error handling
   * @private
   */
  private async convertSlotsToTimeZoneAware(
    slots: TimeSlot[],
    businessTimeZone: string,
    userTimeZone?: string,
    context?: TimeZoneErrorContext,
  ): Promise<TimeSlotWithTimeZone[]> {
    const errorContext: TimeZoneErrorContext = {
      operation: 'convertSlotsToTimeZoneAware',
      originalTimeZone: businessTimeZone,
      targetTimeZone: userTimeZone,
      ...context,
    };

    try {
      const convertedSlots: TimeSlotWithTimeZone[] = [];

      for (const slot of slots) {
        try {
          const convertedSlot = await this.convertSlotToTimeZoneAware(
            slot,
            businessTimeZone,
            userTimeZone,
            errorContext,
          );
          convertedSlots.push(convertedSlot);
        } catch (error) {
          this.timeZoneLoggingService.logWarning(
            'convertSlotToTimeZoneAware',
            errorContext,
            `Failed to convert individual slot: ${error.message}`,
            {
              slotStartTime: slot.startTime,
              slotEndTime: slot.endTime,
            },
          );

          // Create a fallback slot with basic timezone info
          const fallbackSlot: TimeSlotWithTimeZone = {
            ...slot,
            businessTimeZone: 'UTC',
            userTimeZone: 'UTC',
            displayTimes: {
              startTime: slot.startTime.toISOString(),
              endTime: slot.endTime.toISOString(),
              timeZoneAbbr: 'UTC',
            },
          };
          convertedSlots.push(fallbackSlot);
        }
      }

      return convertedSlots;
    } catch (error) {
      this.timeZoneLoggingService.logError(
        'convertSlotsToTimeZoneAware',
        errorContext,
        error as Error,
      );

      // Return slots with UTC fallback
      return slots.map((slot) => ({
        ...slot,
        businessTimeZone: 'UTC',
        userTimeZone: 'UTC',
        displayTimes: {
          startTime: slot.startTime.toISOString(),
          endTime: slot.endTime.toISOString(),
          timeZoneAbbr: 'UTC',
        },
      }));
    }
  }

  /**
   * Convert a single time slot to timezone-aware format with error handling
   * @private
   */
  private async convertSlotToTimeZoneAware(
    slot: TimeSlot,
    businessTimeZone: string,
    userTimeZone?: string,
    context?: TimeZoneErrorContext,
  ): Promise<TimeSlotWithTimeZone> {
    const errorContext: TimeZoneErrorContext = {
      operation: 'convertSlotToTimeZoneAware',
      originalTimeZone: businessTimeZone,
      targetTimeZone: userTimeZone,
      dateTime: slot.startTime,
      ...context,
    };

    try {
      const displayTimeZone = userTimeZone || businessTimeZone;

      // Convert times to display timezone with error handling
      let displayStartTime: Date;
      let displayEndTime: Date;

      try {
        displayStartTime = userTimeZone
          ? await this.timeZoneService.convertToUserTime(
              slot.startTime,
              undefined,
              userTimeZone,
              errorContext,
            )
          : await this.timeZoneService.convertToBusinessTime(
              slot.startTime,
              errorContext.businessId!,
              errorContext,
            );

        displayEndTime = userTimeZone
          ? await this.timeZoneService.convertToUserTime(
              slot.endTime,
              undefined,
              userTimeZone,
              errorContext,
            )
          : await this.timeZoneService.convertToBusinessTime(
              slot.endTime,
              errorContext.businessId!,
              errorContext,
            );
      } catch (conversionError) {
        this.timeZoneLoggingService.logWarning(
          'timezone-conversion',
          errorContext,
          `Timezone conversion failed, using UTC times: ${conversionError.message}`,
          {
            slotStartTime: slot.startTime,
            slotEndTime: slot.endTime,
            requestedTimeZone: displayTimeZone,
          },
        );

        // Fallback to UTC times
        displayStartTime = slot.startTime;
        displayEndTime = slot.endTime;
      }

      // Format display times with error handling
      let startTimeFormatted: string;
      let endTimeFormatted: string;
      let timeZoneAbbr: string;

      try {
        startTimeFormatted = this.formatTimeForDisplay(displayStartTime);
        endTimeFormatted = this.formatTimeForDisplay(displayEndTime);
        timeZoneAbbr = this.timeZoneService.getTimeZoneAbbreviation(
          displayTimeZone,
          displayStartTime,
        );
      } catch (formatError) {
        this.timeZoneLoggingService.logWarning(
          'time-formatting',
          errorContext,
          `Time formatting failed, using ISO strings: ${formatError.message}`,
          {
            displayStartTime,
            displayEndTime,
            displayTimeZone,
          },
        );

        // Fallback to ISO string formatting
        startTimeFormatted = displayStartTime.toISOString();
        endTimeFormatted = displayEndTime.toISOString();
        timeZoneAbbr = displayTimeZone;
      }

      return {
        ...slot,
        businessTimeZone,
        userTimeZone,
        displayTimes: {
          startTime: startTimeFormatted,
          endTime: endTimeFormatted,
          timeZoneAbbr,
        },
      };
    } catch (error) {
      this.timeZoneLoggingService.logError(
        'convertSlotToTimeZoneAware',
        errorContext,
        error as Error,
      );

      // Return slot with UTC fallback
      return {
        ...slot,
        businessTimeZone: 'UTC',
        userTimeZone: 'UTC',
        displayTimes: {
          startTime: slot.startTime.toISOString(),
          endTime: slot.endTime.toISOString(),
          timeZoneAbbr: 'UTC',
        },
      };
    }
  }

  /**
   * Convert hourly groups to timezone-aware format
   * @private
   */
  private async convertHourlyGroupsToTimeZoneAware(
    hourlyGroups: HourlySlotGroup[],
    businessTimeZone: string,
    userTimeZone?: string,
  ): Promise<HourlySlotGroupWithTimeZone[]> {
    const convertedGroups: HourlySlotGroupWithTimeZone[] = [];

    for (const group of hourlyGroups) {
      const availableSlots = await this.convertSlotsToTimeZoneAware(
        group.availableSlots,
        businessTimeZone,
        userTimeZone,
      );
      const unavailableSlots = await this.convertSlotsToTimeZoneAware(
        group.unavailableSlots,
        businessTimeZone,
        userTimeZone,
      );

      convertedGroups.push({
        hour: group.hour,
        hourValue: group.hourValue,
        availableSlots,
        unavailableSlots,
      });
    }

    return convertedGroups;
  }

  /**
   * Format time for display purposes
   * @private
   */
  private formatTimeForDisplay(date: Date): string {
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }

  /**
   * Get existing bookings for a service within a date range
   * @private
   */
  private async getExistingBookings(
    businessId: string,
    serviceId: string | null, // null = get all services for business
    startDate: Date,
    endDate: Date,
  ): Promise<Booking[]> {
    const startOfDay = new Date(startDate);
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date(endDate);
    endOfDay.setHours(23, 59, 59, 999);

    const queryBuilder = this.bookingRepository
      .createQueryBuilder('booking')
      .where('booking.businessId = :businessId', { businessId })
      .andWhere('booking.startTime >= :startOfDay', { startOfDay })
      .andWhere('booking.startTime <= :endOfDay', { endOfDay })
      .andWhere('booking.status IN (:...activeStatuses)', {
        activeStatuses: [BookingStatus.APPROVED],
      });

    // Only filter by service if serviceId is provided
    if (serviceId) {
      queryBuilder.andWhere('booking.serviceId = :serviceId', { serviceId });
    }

    return queryBuilder.getMany();
  }

  /**
   * Generate time slots based on business availability and service duration
   * @private
   */
  private generateTimeSlots(
    service: Service,
    availability: Availability[],
    startDate: Date,
    endDate: Date,
    existingBookings: Booking[],
    filterPastSlots?: boolean,
    businessTimezone?: string,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const currentDate = new Date(startDate);

    console.log(
      'ScheduleService - generateTimeSlots for:',
      startDate.toDateString(),
    );

    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay();
      const dayAvailability = availability.find(
        (avail) => avail.dayOfWeek === dayOfWeek && !avail.isClosed,
      );

      console.log(
        `ScheduleService - Day ${currentDate.toDateString()}: ${dayAvailability ? 'Available' : 'No availability'}`,
      );

      if (dayAvailability) {
        const daySlots = this.generateDaySlots(
          service,
          new Date(currentDate), // Create a new Date object to avoid mutation
          dayAvailability,
          existingBookings,
          filterPastSlots,
          businessTimezone,
        );
        console.log(
          `ScheduleService - Generated ${daySlots.length} slots for ${currentDate.toDateString()}`,
        );
        slots.push(...daySlots);
      } else {
        console.log(
          `ScheduleService - No availability configured for ${currentDate.toDateString()} (day ${dayOfWeek})`,
        );
      }

      // Move to next day - create new date to avoid mutation
      currentDate.setDate(currentDate.getDate() + 1);
    }

    console.log('ScheduleService - Final slots result:', {
      totalSlots: slots.length,
      dateRange:
        slots.length > 0
          ? {
              first: slots[0].startTime.toISOString(),
              last: slots[slots.length - 1].startTime.toISOString(),
            }
          : null,
    });

    return slots;
  }

  /**
   * Generate all time slots (both available and unavailable) based on business availability and service duration
   * @private
   */
  private generateAllTimeSlots(
    service: Service,
    availability: Availability[],
    startDate: Date,
    endDate: Date,
    existingBookings: Booking[],
    filterPastSlots?: boolean,
    businessTimezone?: string,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const currentDate = new Date(startDate);

    console.log(
      'ScheduleService - generateAllTimeSlots for:',
      startDate.toDateString(),
    );

    while (currentDate <= endDate) {
      const dayOfWeek = currentDate.getDay();
      const dayAvailability = availability.find(
        (avail) => avail.dayOfWeek === dayOfWeek && !avail.isClosed,
      );

      console.log(
        `ScheduleService - Day ${currentDate.toDateString()}: ${dayAvailability ? 'Available' : 'No availability'}`,
      );

      if (dayAvailability) {
        const daySlots = this.generateAllDaySlots(
          service,
          new Date(currentDate), // Create a new Date object to avoid mutation
          dayAvailability,
          existingBookings,
          filterPastSlots,
          businessTimezone,
        );
        console.log(
          `ScheduleService - Generated ${daySlots.length} slots for ${currentDate.toDateString()}`,
        );
        slots.push(...daySlots);
      } else {
        console.log(
          `ScheduleService - No availability configured for ${currentDate.toDateString()} (day ${dayOfWeek})`,
        );
      }

      // Move to next day - create new date to avoid mutation
      currentDate.setDate(currentDate.getDate() + 1);
    }

    console.log('ScheduleService - Final slots result:', {
      totalSlots: slots.length,
      dateRange:
        slots.length > 0
          ? {
              first: slots[0].startTime.toISOString(),
              last: slots[slots.length - 1].startTime.toISOString(),
            }
          : null,
    });

    return slots;
  }

  /**
   * Generate time slots for a specific day
   * @private
   */
  private generateDaySlots(
    service: Service,
    date: Date,
    availability: Availability,
    existingBookings: Booking[],
    filterPastSlots?: boolean,
    businessTimezone?: string,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];

    // Skip if the day is closed
    if (availability.isClosed) {
      return slots;
    }

    // Check if using new periods format or legacy format
    if (availability.periods && availability.periods.length > 0) {
      // NEW FORMAT: Generate slots for each period
      for (const period of availability.periods) {
        const periodSlots = this.generatePeriodSlots(
          service,
          date,
          period.openTime,
          period.closeTime,
          existingBookings,
          filterPastSlots,
          businessTimezone,
        );
        slots.push(...periodSlots);
      }
      return slots;
    }

    // LEGACY FORMAT: Fallback to single openTime/closeTime
    if (!availability.openTime || !availability.closeTime) {
      return slots;
    }

    // Parse open and close times
    const [openHour, openMinute] = availability.openTime.split(':').map(Number);
    const [closeHour, closeMinute] = availability.closeTime
      .split(':')
      .map(Number);

    // Cross-midnight periods are no longer supported
    // Close time must be after open time on the same day
    // Exception 1: 00:00 (midnight) is allowed as end of day
    // Exception 2: 00:00 -> 00:00 represents 24-hour operation
    const isClosingAtMidnight = closeHour === 0 && closeMinute === 0;
    const is24HourOperation = openHour === 0 && openMinute === 0 && closeHour === 0 && closeMinute === 0;
    const spansMidnight = !is24HourOperation && !isClosingAtMidnight && (openHour > closeHour ||
                          (openHour === closeHour && openMinute >= closeMinute));

    // Skip this day if it has an invalid cross-midnight period
    if (spansMidnight) {
      console.warn(`ScheduleService - Skipping day ${date.toDateString()} with invalid cross-midnight period (${availability.openTime} - ${availability.closeTime})`);
      return slots;
    }

    // Create start and end times for the day (same day only)
    const dayStart = new Date(date);
    dayStart.setHours(openHour, openMinute, 0, 0);

    const dayEnd = new Date(date);
    // If closing at midnight (00:00), treat it as end of the same day
    if (isClosingAtMidnight) {
      dayEnd.setDate(dayEnd.getDate() + 1); // Move to next day midnight
      dayEnd.setHours(0, 0, 0, 0);
    } else {
      dayEnd.setHours(closeHour, closeMinute, 0, 0);
    }

    // Generate slots based on service duration
    const slotDurationMs = service.durationMin * 60 * 1000;
    let currentSlotStart = new Date(dayStart);

    // Get current time in business timezone for accurate filtering
    const currentTimeInBusinessTz =
      this.getCurrentTimeInTimezone(businessTimezone);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);
    const isToday = dateOnly.getTime() === today.getTime();

    // Calculate the next full hour cutoff time for today's slots
    let nextHourCutoff: Date | null = null;
    if (filterPastSlots && isToday) {
      nextHourCutoff = new Date(currentTimeInBusinessTz);
      // Round up to the next full hour
      nextHourCutoff.setMinutes(0, 0, 0);
      nextHourCutoff.setHours(nextHourCutoff.getHours() + 1);

      console.log(
        `ScheduleService - Current time: ${currentTimeInBusinessTz.toLocaleTimeString()}, Next hour cutoff: ${nextHourCutoff.toLocaleTimeString()}`,
      );
    }

    while (currentSlotStart.getTime() + slotDurationMs <= dayEnd.getTime()) {
      const currentSlotEnd = new Date(
        currentSlotStart.getTime() + slotDurationMs,
      );

      // Filter past slots if requested and date is today - show slots from next full hour
      if (
        filterPastSlots &&
        isToday &&
        nextHourCutoff &&
        currentSlotStart < nextHourCutoff
      ) {
        // Move to next slot (30-minute intervals)
        currentSlotStart = new Date(
          currentSlotStart.getTime() + 30 * 60 * 1000,
        );
        continue;
      }

      // Count existing bookings for this time slot
      const overlappingBookings = this.countOverlappingBookings(
        existingBookings,
        currentSlotStart,
        currentSlotEnd,
      );

      // Get business capacity (use 999 as unlimited if not set)
      const businessCapacity = service.business.maxConcurrentBookings;

      const availableCapacity = businessCapacity - overlappingBookings;
      const isAvailable = availableCapacity > 0;
      const isFullyBooked = availableCapacity <= 0; // Fix: include negative capacity as fully booked

      // Determine display status
      let displayStatus: 'available' | 'fully-booked' | 'past';
      if (isAvailable) {
        displayStatus = 'available';
      } else {
        displayStatus = 'fully-booked'; // Fix: any non-available slot is fully booked
      }

      // Debug logging for negative capacity to help identify the root cause
      if (availableCapacity < 0) {
        console.warn('ScheduleService - Negative capacity detected:', {
          serviceId: service.id,
          serviceName: service.name,
          businessCapacity: businessCapacity,
          overlappingBookings,
          availableCapacity,
          slotTime: `${currentSlotStart.toISOString()} - ${currentSlotEnd.toISOString()}`,
          method: 'generateDaySlots',
        });
      }

      // Ensure capacity is never negative in the response
      const normalizedCapacity = Math.max(0, availableCapacity);

      // Only include slots that are available or have some capacity
      if (isAvailable) {
        slots.push({
          startTime: new Date(currentSlotStart),
          endTime: new Date(currentSlotEnd),
          availableCapacity: normalizedCapacity, // Use normalized capacity
          totalCapacity: businessCapacity,
          isAvailable,
          isFullyBooked,
          displayStatus,
        });
      }

      // Move to next slot (30-minute intervals)
      currentSlotStart = new Date(currentSlotStart.getTime() + 30 * 60 * 1000);
    }

    return slots;
  }

  /**
   * Generate all time slots (both available and unavailable) for a specific day
   * @private
   */
  private generateAllDaySlots(
    service: Service,
    date: Date,
    availability: Availability,
    existingBookings: Booking[],
    filterPastSlots?: boolean,
    businessTimezone?: string,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];

    // Skip if the day is closed
    if (availability.isClosed) {
      return slots;
    }

    // Check if using new periods format or legacy format
    if (availability.periods && availability.periods.length > 0) {
      // NEW FORMAT: Generate slots for each period
      for (const period of availability.periods) {
        const periodSlots = this.generateAllPeriodSlots(
          service,
          date,
          period.openTime,
          period.closeTime,
          existingBookings,
          filterPastSlots,
          businessTimezone,
        );
        slots.push(...periodSlots);
      }
      return slots;
    }

    // LEGACY FORMAT: Fallback to single openTime/closeTime
    if (!availability.openTime || !availability.closeTime) {
      return slots;
    }

    // Parse open and close times
    const [openHour, openMinute] = availability.openTime.split(':').map(Number);
    const [closeHour, closeMinute] = availability.closeTime
      .split(':')
      .map(Number);

    // Cross-midnight periods are no longer supported
    // Close time must be after open time on the same day
    // Exception 1: 00:00 (midnight) is allowed as end of day
    // Exception 2: 00:00 -> 00:00 represents 24-hour operation
    const isClosingAtMidnight = closeHour === 0 && closeMinute === 0;
    const is24HourOperation = openHour === 0 && openMinute === 0 && closeHour === 0 && closeMinute === 0;
    const spansMidnight = !is24HourOperation && !isClosingAtMidnight && (openHour > closeHour ||
                          (openHour === closeHour && openMinute >= closeMinute));

    // Skip this day if it has an invalid cross-midnight period
    if (spansMidnight) {
      console.warn(`ScheduleService - Skipping day ${date.toDateString()} with invalid cross-midnight period (${availability.openTime} - ${availability.closeTime})`);
      return slots;
    }

    // Create start and end times for the day (same day only)
    const dayStart = new Date(date);
    dayStart.setHours(openHour, openMinute, 0, 0);

    const dayEnd = new Date(date);
    // If closing at midnight (00:00), treat it as end of the same day
    if (isClosingAtMidnight) {
      dayEnd.setDate(dayEnd.getDate() + 1); // Move to next day midnight
      dayEnd.setHours(0, 0, 0, 0);
    } else {
      dayEnd.setHours(closeHour, closeMinute, 0, 0);
    }

    // Generate slots based on service duration
    const slotDurationMs = service.durationMin * 60 * 1000;
    let currentSlotStart = new Date(dayStart);

    // Get current time in business timezone for accurate filtering
    const currentTimeInBusinessTz =
      this.getCurrentTimeInTimezone(businessTimezone);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);
    const isToday = dateOnly.getTime() === today.getTime();

    // Calculate the next full hour cutoff time for today's slots
    let nextHourCutoff: Date | null = null;
    if (filterPastSlots && isToday) {
      nextHourCutoff = new Date(currentTimeInBusinessTz);
      // Round up to the next full hour
      nextHourCutoff.setMinutes(0, 0, 0);
      nextHourCutoff.setHours(nextHourCutoff.getHours() + 1);

      console.log(
        `ScheduleService - Current time: ${currentTimeInBusinessTz.toLocaleTimeString()}, Next hour cutoff: ${nextHourCutoff.toLocaleTimeString()}`,
      );
    }

    while (currentSlotStart.getTime() + slotDurationMs <= dayEnd.getTime()) {
      const currentSlotEnd = new Date(
        currentSlotStart.getTime() + slotDurationMs,
      );

      // Filter past slots if requested and date is today - show slots from next full hour
      if (
        filterPastSlots &&
        isToday &&
        nextHourCutoff &&
        currentSlotStart < nextHourCutoff
      ) {
        // Move to next slot (30-minute intervals)
        currentSlotStart = new Date(
          currentSlotStart.getTime() + 30 * 60 * 1000,
        );
        continue;
      }

      // Count existing bookings for this time slot
      const overlappingBookings = this.countOverlappingBookings(
        existingBookings,
        currentSlotStart,
        currentSlotEnd,
      );

      // Get business capacity (use 999 as unlimited if not set)
      const businessCapacity = service.business.maxConcurrentBookings;

      const availableCapacity = businessCapacity - overlappingBookings;
      const isAvailable = availableCapacity > 0;
      const isFullyBooked = availableCapacity <= 0; // Fix: include negative capacity as fully booked

      // Determine display status
      let displayStatus: 'available' | 'fully-booked' | 'past';
      if (isAvailable) {
        displayStatus = 'available';
      } else {
        displayStatus = 'fully-booked'; // Fix: any non-available slot is fully booked
      }

      // Debug logging for negative capacity to help identify the root cause
      if (availableCapacity < 0) {
        console.warn('ScheduleService - Negative capacity detected:', {
          serviceId: service.id,
          serviceName: service.name,
          businessCapacity: businessCapacity,
          overlappingBookings,
          availableCapacity,
          slotTime: `${currentSlotStart.toISOString()} - ${currentSlotEnd.toISOString()}`,
          method: 'generateAllDaySlots',
        });
      }

      // Ensure capacity is never negative in the response
      const normalizedCapacity = Math.max(0, availableCapacity);

      // Include ALL slots (both available and unavailable)
      slots.push({
        startTime: new Date(currentSlotStart),
        endTime: new Date(currentSlotEnd),
        availableCapacity: normalizedCapacity, // Use normalized capacity
        totalCapacity: businessCapacity,
        isAvailable,
        isFullyBooked,
        displayStatus,
      });

      // Move to next slot (30-minute intervals)
      currentSlotStart = new Date(currentSlotStart.getTime() + 30 * 60 * 1000);
    }

    return slots;
  }

  /**
   * Categorize slots by availability status
   * @private
   */
  private categorizeSlotsByAvailability(slots: TimeSlot[]): {
    available: TimeSlot[];
    unavailable: TimeSlot[];
  } {
    const available: TimeSlot[] = [];
    const unavailable: TimeSlot[] = [];

    for (const slot of slots) {
      if (slot.isAvailable) {
        available.push(slot);
      } else {
        unavailable.push(slot);
      }
    }

    return { available, unavailable };
  }

  /**
   * Group slots by hour for display purposes
   * @private
   */
  private groupSlotsByHour(slots: TimeSlot[]): HourlySlotGroup[] {
    const hourGroups = new Map<number, HourlySlotGroup>();

    // Group slots by their start time hour
    for (const slot of slots) {
      const hour = slot.startTime.getHours();

      if (!hourGroups.has(hour)) {
        hourGroups.set(hour, {
          hour: this.formatHourDisplay(hour),
          hourValue: hour,
          availableSlots: [],
          unavailableSlots: [],
        });
      }

      const group = hourGroups.get(hour)!;
      if (slot.isAvailable) {
        group.availableSlots.push(slot);
      } else {
        group.unavailableSlots.push(slot);
      }
    }

    // Convert map to array and sort by hour
    return Array.from(hourGroups.values()).sort(
      (a, b) => a.hourValue - b.hourValue,
    );
  }

  /**
   * Format hour value to display format (e.g., 8 -> "08:00am")
   * @private
   */
  private formatHourDisplay(hour: number): string {
    const period = hour >= 12 ? 'pm' : 'am';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    const paddedHour = displayHour.toString().padStart(2, '0');
    return `${paddedHour}:00${period}`;
  }

  /**
   * Generate time slots for a single availability period (available slots only)
   * Cross-midnight periods are no longer supported
   * @private
   */
  private generatePeriodSlots(
    service: Service,
    date: Date,
    openTime: string,
    closeTime: string,
    existingBookings: Booking[],
    filterPastSlots?: boolean,
    businessTimezone?: string,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];

    // Parse open and close times
    const [openHour, openMinute] = openTime.split(':').map(Number);
    const [closeHour, closeMinute] = closeTime.split(':').map(Number);

    // Validate that this is not a cross-midnight period
    // Exception 1: 00:00 (midnight) is allowed as end of day
    // Exception 2: 00:00 -> 00:00 represents 24-hour operation
    const isClosingAtMidnight = closeHour === 0 && closeMinute === 0;
    const is24HourOperation = openHour === 0 && openMinute === 0 && closeHour === 0 && closeMinute === 0;
    const spansMidnight = !is24HourOperation && !isClosingAtMidnight && (openHour > closeHour || (openHour === closeHour && openMinute >= closeMinute));
    if (spansMidnight) {
      console.warn(`ScheduleService - Skipping period with invalid cross-midnight times (${openTime} - ${closeTime})`);
      return slots;
    }

    // Create start and end times for the period (same day only)
    const periodStart = new Date(date);
    periodStart.setHours(openHour, openMinute, 0, 0);

    const periodEnd = new Date(date);
    // If closing at midnight (00:00), treat it as end of the same day
    if (isClosingAtMidnight) {
      periodEnd.setDate(periodEnd.getDate() + 1); // Move to next day midnight
      periodEnd.setHours(0, 0, 0, 0);
    } else {
      periodEnd.setHours(closeHour, closeMinute, 0, 0);
    }

    // Generate slots based on service duration
    const slotDurationMs = service.durationMin * 60 * 1000;
    let currentSlotStart = new Date(periodStart);

    // Get current time in business timezone for accurate filtering
    const currentTimeInBusinessTz =
      this.getCurrentTimeInTimezone(businessTimezone);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);
    const isToday = dateOnly.getTime() === today.getTime();

    // Calculate the next full hour cutoff time for today's slots
    let nextHourCutoff: Date | null = null;
    if (filterPastSlots && isToday) {
      nextHourCutoff = new Date(currentTimeInBusinessTz);
      // Round up to the next full hour
      nextHourCutoff.setMinutes(0, 0, 0);
      nextHourCutoff.setHours(nextHourCutoff.getHours() + 1);
    }

    while (currentSlotStart.getTime() + slotDurationMs <= periodEnd.getTime()) {
      const currentSlotEnd = new Date(
        currentSlotStart.getTime() + slotDurationMs,
      );

      // Filter past slots if requested and date is today - show slots from next full hour
      if (
        filterPastSlots &&
        isToday &&
        nextHourCutoff &&
        currentSlotStart < nextHourCutoff
      ) {
        // Move to next slot (30-minute intervals)
        currentSlotStart = new Date(
          currentSlotStart.getTime() + 30 * 60 * 1000,
        );
        continue;
      }

      // Count existing bookings for this time slot
      const overlappingBookings = this.countOverlappingBookings(
        existingBookings,
        currentSlotStart,
        currentSlotEnd,
      );

      // Get business capacity
      const businessCapacity = service.business.maxConcurrentBookings;

      const availableCapacity = businessCapacity - overlappingBookings;
      const isAvailable = availableCapacity > 0;
      const isFullyBooked = availableCapacity <= 0;

      // Determine display status
      let displayStatus: 'available' | 'fully-booked' | 'past';
      if (isAvailable) {
        displayStatus = 'available';
      } else {
        displayStatus = 'fully-booked';
      }

      // Ensure capacity is never negative in the response
      const normalizedCapacity = Math.max(0, availableCapacity);

      // Only include slots that are available
      if (isAvailable) {
        slots.push({
          startTime: new Date(currentSlotStart),
          endTime: new Date(currentSlotEnd),
          availableCapacity: normalizedCapacity,
          totalCapacity: businessCapacity,
          isAvailable,
          isFullyBooked,
          displayStatus,
        });
      }

      // Move to next slot (30-minute intervals)
      currentSlotStart = new Date(currentSlotStart.getTime() + 30 * 60 * 1000);
    }

    return slots;
  }

  /**
   * Generate all time slots for a single availability period (both available and unavailable)
   * Cross-midnight periods are no longer supported
   * @private
   */
  private generateAllPeriodSlots(
    service: Service,
    date: Date,
    openTime: string,
    closeTime: string,
    existingBookings: Booking[],
    filterPastSlots?: boolean,
    businessTimezone?: string,
  ): TimeSlot[] {
    const slots: TimeSlot[] = [];

    // Parse open and close times
    const [openHour, openMinute] = openTime.split(':').map(Number);
    const [closeHour, closeMinute] = closeTime.split(':').map(Number);

    // Validate that this is not a cross-midnight period
    // Exception 1: 00:00 (midnight) is allowed as end of day
    // Exception 2: 00:00 -> 00:00 represents 24-hour operation
    const isClosingAtMidnight = closeHour === 0 && closeMinute === 0;
    const is24HourOperation = openHour === 0 && openMinute === 0 && closeHour === 0 && closeMinute === 0;
    const spansMidnight = !is24HourOperation && !isClosingAtMidnight && (openHour > closeHour || (openHour === closeHour && openMinute >= closeMinute));
    if (spansMidnight) {
      console.warn(`ScheduleService - Skipping period with invalid cross-midnight times (${openTime} - ${closeTime})`);
      return slots;
    }

    // Create start and end times for the period (same day only)
    const periodStart = new Date(date);
    periodStart.setHours(openHour, openMinute, 0, 0);

    const periodEnd = new Date(date);
    // If closing at midnight (00:00), treat it as end of the same day
    if (isClosingAtMidnight) {
      periodEnd.setDate(periodEnd.getDate() + 1); // Move to next day midnight
      periodEnd.setHours(0, 0, 0, 0);
    } else {
      periodEnd.setHours(closeHour, closeMinute, 0, 0);
    }

    // Generate slots based on service duration
    const slotDurationMs = service.durationMin * 60 * 1000;
    let currentSlotStart = new Date(periodStart);

    // Get current time in business timezone for accurate filtering
    const currentTimeInBusinessTz =
      this.getCurrentTimeInTimezone(businessTimezone);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);
    const isToday = dateOnly.getTime() === today.getTime();

    // Calculate the next full hour cutoff time for today's slots
    let nextHourCutoff: Date | null = null;
    if (filterPastSlots && isToday) {
      nextHourCutoff = new Date(currentTimeInBusinessTz);
      // Round up to the next full hour
      nextHourCutoff.setMinutes(0, 0, 0);
      nextHourCutoff.setHours(nextHourCutoff.getHours() + 1);
    }

    while (currentSlotStart.getTime() + slotDurationMs <= periodEnd.getTime()) {
      const currentSlotEnd = new Date(
        currentSlotStart.getTime() + slotDurationMs,
      );

      // Filter past slots if requested and date is today - show slots from next full hour
      if (
        filterPastSlots &&
        isToday &&
        nextHourCutoff &&
        currentSlotStart < nextHourCutoff
      ) {
        // Move to next slot (30-minute intervals)
        currentSlotStart = new Date(
          currentSlotStart.getTime() + 30 * 60 * 1000,
        );
        continue;
      }

      // Count existing bookings for this time slot
      const overlappingBookings = this.countOverlappingBookings(
        existingBookings,
        currentSlotStart,
        currentSlotEnd,
      );

      // Get business capacity
      const businessCapacity = service.business.maxConcurrentBookings;

      const availableCapacity = businessCapacity - overlappingBookings;
      const isAvailable = availableCapacity > 0;
      const isFullyBooked = availableCapacity <= 0;

      // Determine display status
      let displayStatus: 'available' | 'fully-booked' | 'past';
      if (isAvailable) {
        displayStatus = 'available';
      } else {
        displayStatus = 'fully-booked';
      }

      // Ensure capacity is never negative in the response
      const normalizedCapacity = Math.max(0, availableCapacity);

      // Include ALL slots (both available and unavailable)
      slots.push({
        startTime: new Date(currentSlotStart),
        endTime: new Date(currentSlotEnd),
        availableCapacity: normalizedCapacity,
        totalCapacity: businessCapacity,
        isAvailable,
        isFullyBooked,
        displayStatus,
      });

      // Move to next slot (30-minute intervals)
      currentSlotStart = new Date(currentSlotStart.getTime() + 30 * 60 * 1000);
    }

    return slots;
  }

  /**
   * Count overlapping bookings for a time slot
   * @private
   */
  private countOverlappingBookings(
    bookings: Booking[],
    slotStart: Date,
    slotEnd: Date,
  ): number {
    return bookings.filter((booking) => {
      // Check if booking overlaps with the slot
      return booking.startTime < slotEnd && booking.endTime > slotStart;
    }).length;
  }

  /**
   * Check if a time slot has available capacity
   * @private
   */
  private async checkSlotCapacity(
    businessId: string,
    serviceId: string,
    startTime: Date,
    endTime: Date,
    businessCapacity: number,
  ): Promise<boolean> {
    const overlappingBookings = await this.bookingRepository
      .createQueryBuilder('booking')
      .where('booking.businessId = :businessId', { businessId })
      .andWhere('booking.serviceId = :serviceId', { serviceId })
      .andWhere('booking.startTime < :endTime', { endTime })
      .andWhere('booking.endTime > :startTime', { startTime })
      .andWhere('booking.status IN (:...activeStatuses)', {
        activeStatuses: [BookingStatus.APPROVED],
      })
      .getCount();

    return overlappingBookings < businessCapacity;
  }

  /**
   * Validate that a date is within the allowed booking range (today or any future date)
   * @private
   */
  private validateDateRange(date: Date): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    if (dateOnly < today) {
      throw new BadRequestException('Booking date cannot be in the past');
    }

    // No upper limit - allow any future date
  }

  /**
   * Get business timezone from database
   * @private
   */
  private async getBusinessTimezone(businessId: string): Promise<string> {
    const business = await this.businessRepository.findOne({
      where: { id: businessId },
      select: ['timeZone'],
    });

    if (!business) {
      throw new NotFoundException('Business not found');
    }

    return business.timeZone || 'UTC';
  }

  /**
   * Get current time in the specified timezone
   * @private
   */
  private getCurrentTimeInTimezone(timezone?: string): Date {
    if (!timezone) {
      return new Date();
    }

    try {
      // Normalize the timezone first
      const normalizedTimezone = this.normalizeTimezone(timezone);

      // Create a date in the business timezone
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;

      // Get timezone offset for the business location
      const businessTime = new Date(
        utc + this.getTimezoneOffset(normalizedTimezone, now),
      );

      return businessTime;
    } catch (error) {
      // Fallback to UTC if timezone parsing fails
      console.warn(
        `Failed to parse timezone ${timezone}, falling back to UTC:`,
        error,
      );
      return new Date();
    }
  }

  /**
   * Get timezone offset in milliseconds for a given timezone
   * @private
   */
  private getTimezoneOffset(timezone: string, date: Date): number {
    try {
      // Normalize common timezone names
      const normalizedTimezone = this.normalizeTimezone(timezone);

      // Use Intl.DateTimeFormat to get the timezone offset
      const utcDate = new Date(
        date.toLocaleString('en-US', { timeZone: 'UTC' }),
      );
      const tzDate = new Date(
        date.toLocaleString('en-US', { timeZone: normalizedTimezone }),
      );

      return tzDate.getTime() - utcDate.getTime();
    } catch (error) {
      console.warn(
        `Failed to calculate timezone offset for ${timezone}:`,
        error,
      );
      return 0; // Fallback to UTC
    }
  }

  /**
   * Normalize common timezone names to IANA timezone identifiers
   * @param timezone - The timezone string to normalize
   * @returns Normalized IANA timezone identifier
   * @private
   */
  private normalizeTimezone(timezone: string): string {
    if (!timezone) return 'UTC';

    const timezoneMap: Record<string, string> = {
      malaysia: 'Asia/Kuala_Lumpur',
      singapore: 'Asia/Singapore',
      thailand: 'Asia/Bangkok',
      indonesia: 'Asia/Jakarta',
      philippines: 'Asia/Manila',
      vietnam: 'Asia/Ho_Chi_Minh',
      australia: 'Australia/Sydney',
      japan: 'Asia/Tokyo',
      korea: 'Asia/Seoul',
      china: 'Asia/Shanghai',
      india: 'Asia/Kolkata',
      uk: 'Europe/London',
      usa: 'America/New_York',
      canada: 'America/Toronto',
    };

    const normalized = timezoneMap[timezone.toLowerCase()];
    return normalized || timezone;
  }
}
