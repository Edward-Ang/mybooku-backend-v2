import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BookingsService } from '../bookings.service';
import { Booking } from '../entities/booking.entity';
import { BusinessService } from '../../business/business.service';
import { TimeZoneService } from '../../common/services/timezone.service';
import { BookingNotificationService } from '../services/booking-notification.service';
import { CreateBookingDto } from '../dto/create-booking.dto';
import { BookingStatus } from '../enum/booking.enum';

describe('BookingsService - Timezone Integration', () => {
  let service: BookingsService;
  let bookingRepository: Repository<Booking>;
  let businessService: BusinessService;
  let timeZoneService: TimeZoneService;
  let notificationService: BookingNotificationService;

  const mockBookingRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getCount: jest.fn().mockResolvedValue(0),
    })),
  };

  const mockBusinessService = {
    findBySlug: jest.fn(),
  };

  const mockTimeZoneService = {
    getBusinessTimeZone: jest.fn(),
    validateTimeZone: jest.fn(),
    convertFromUTC: jest.fn(),
    getTimeZoneAbbreviation: jest.fn(),
    getTimeZoneOffset: jest.fn(),
    isDSTTransition: jest.fn(),
  };

  const mockNotificationService = {
    sendBookingConfirmationEmail: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        {
          provide: getRepositoryToken(Booking),
          useValue: mockBookingRepository,
        },
        {
          provide: BusinessService,
          useValue: mockBusinessService,
        },
        {
          provide: TimeZoneService,
          useValue: mockTimeZoneService,
        },
        {
          provide: BookingNotificationService,
          useValue: mockNotificationService,
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );
    businessService = module.get<BusinessService>(BusinessService);
    timeZoneService = module.get<TimeZoneService>(TimeZoneService);
    notificationService = module.get<BookingNotificationService>(
      BookingNotificationService,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createPublicBooking with timezone handling', () => {
    it('should create booking with timezone metadata and send confirmation email', async () => {
      // Arrange
      const businessSlug = 'test-business';
      const userTimeZone = 'America/New_York';
      const businessTimeZone = 'America/Los_Angeles';

      const mockBusiness = {
        id: 'business-123',
        timeZone: businessTimeZone,
      };

      const createBookingDto: CreateBookingDto = {
        businessId: 'business-123',
        serviceId: 'service-123',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        customerPhone: '+1234567890',
        startTime: '2025-03-15T14:00:00.000Z',
        endTime: '2025-03-15T15:00:00.000Z',
        userTimeZone,
      };

      const mockSavedBooking = {
        id: 'booking-123',
        ...createBookingDto,
        businessTimeZone,
        userTimeZone,
        startTime: new Date('2025-03-15T14:00:00.000Z'),
        endTime: new Date('2025-03-15T15:00:00.000Z'),
        status: BookingStatus.PENDING,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock business service
      mockBusinessService.findBySlug.mockResolvedValue(mockBusiness);

      // Mock timezone service
      mockTimeZoneService.validateTimeZone.mockReturnValue(true);
      mockTimeZoneService.convertFromUTC.mockImplementation((date, tz) => {
        // Simple mock conversion
        return new Date(
          date.getTime() - (tz === 'America/New_York' ? 5 : 8) * 60 * 60 * 1000,
        );
      });
      mockTimeZoneService.getTimeZoneAbbreviation.mockReturnValue('EST');
      mockTimeZoneService.getTimeZoneOffset.mockReturnValue(-5);
      mockTimeZoneService.isDSTTransition.mockReturnValue(false);

      // Mock repository
      mockBookingRepository.create.mockReturnValue(mockSavedBooking);
      mockBookingRepository.save.mockResolvedValue(mockSavedBooking);

      // Mock notification service
      mockNotificationService.sendBookingConfirmationEmail.mockResolvedValue(
        true,
      );

      // Act
      const result = await service.createPublicBooking(
        businessSlug,
        createBookingDto,
        userTimeZone,
      );

      // Assert
      expect(mockBusinessService.findBySlug).toHaveBeenCalledWith(businessSlug);
      expect(mockTimeZoneService.validateTimeZone).toHaveBeenCalledWith(
        userTimeZone,
      );

      expect(mockBookingRepository.create).toHaveBeenCalledWith({
        ...createBookingDto,
        businessId: mockBusiness.id,
        businessTimeZone,
        userTimeZone,
      });

      expect(mockBookingRepository.save).toHaveBeenCalled();
      expect(
        mockNotificationService.sendBookingConfirmationEmail,
      ).toHaveBeenCalled();

      // Verify the result has timezone information
      expect(result).toHaveProperty('businessTimeZone', businessTimeZone);
      expect(result).toHaveProperty('userTimeZone', userTimeZone);
      expect(result).toHaveProperty('displayTimes');
      expect(result).toHaveProperty('timeZoneInfo');
      expect(result.timeZoneInfo.hasDifferentTimeZones).toBe(true);
    });

    it('should handle booking creation without user timezone', async () => {
      // Arrange
      const businessSlug = 'test-business';
      const businessTimeZone = 'America/Los_Angeles';

      const mockBusiness = {
        id: 'business-123',
        timeZone: businessTimeZone,
      };

      const createBookingDto: CreateBookingDto = {
        businessId: 'business-123',
        serviceId: 'service-123',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        customerPhone: '+1234567890',
        startTime: '2025-03-15T14:00:00.000Z',
        endTime: '2025-03-15T15:00:00.000Z',
      };

      const mockSavedBooking = {
        id: 'booking-123',
        ...createBookingDto,
        businessTimeZone,
        startTime: new Date('2025-03-15T14:00:00.000Z'),
        endTime: new Date('2025-03-15T15:00:00.000Z'),
        status: BookingStatus.PENDING,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock services
      mockBusinessService.findBySlug.mockResolvedValue(mockBusiness);
      mockTimeZoneService.convertFromUTC.mockImplementation(
        (date) => new Date(date),
      );
      mockTimeZoneService.getTimeZoneAbbreviation.mockReturnValue('PST');
      mockTimeZoneService.getTimeZoneOffset.mockReturnValue(-8);
      mockTimeZoneService.isDSTTransition.mockReturnValue(false);
      mockBookingRepository.create.mockReturnValue(mockSavedBooking);
      mockBookingRepository.save.mockResolvedValue(mockSavedBooking);
      mockNotificationService.sendBookingConfirmationEmail.mockResolvedValue(
        true,
      );

      // Act
      const result = await service.createPublicBooking(
        businessSlug,
        createBookingDto,
      );

      // Assert
      expect(result).toHaveProperty('businessTimeZone', businessTimeZone);
      expect(result).toHaveProperty('userTimeZone', undefined);
      expect(result.timeZoneInfo.hasDifferentTimeZones).toBe(false);
    });

    it('should continue booking creation even if email notification fails', async () => {
      // Arrange
      const businessSlug = 'test-business';
      const mockBusiness = {
        id: 'business-123',
        timeZone: 'UTC',
      };

      const createBookingDto: CreateBookingDto = {
        businessId: 'business-123',
        serviceId: 'service-123',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        customerPhone: '+1234567890',
        startTime: '2025-03-15T14:00:00.000Z',
        endTime: '2025-03-15T15:00:00.000Z',
      };

      const mockSavedBooking = {
        id: 'booking-123',
        ...createBookingDto,
        businessTimeZone: 'UTC',
        startTime: new Date('2025-03-15T14:00:00.000Z'),
        endTime: new Date('2025-03-15T15:00:00.000Z'),
        status: BookingStatus.PENDING,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      // Mock services
      mockBusinessService.findBySlug.mockResolvedValue(mockBusiness);
      mockTimeZoneService.convertFromUTC.mockImplementation(
        (date) => new Date(date),
      );
      mockTimeZoneService.getTimeZoneAbbreviation.mockReturnValue('UTC');
      mockTimeZoneService.getTimeZoneOffset.mockReturnValue(0);
      mockTimeZoneService.isDSTTransition.mockReturnValue(false);
      mockBookingRepository.create.mockReturnValue(mockSavedBooking);
      mockBookingRepository.save.mockResolvedValue(mockSavedBooking);

      // Mock notification service to fail
      mockNotificationService.sendBookingConfirmationEmail.mockRejectedValue(
        new Error('Email service unavailable'),
      );

      // Act & Assert - should not throw
      const result = await service.createPublicBooking(
        businessSlug,
        createBookingDto,
      );

      expect(result).toBeDefined();
      expect(result.id).toBe('booking-123');
      expect(
        mockNotificationService.sendBookingConfirmationEmail,
      ).toHaveBeenCalled();
    });
  });
});
