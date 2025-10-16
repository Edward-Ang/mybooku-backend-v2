import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BookingsService } from '../bookings.service';
import { BookingNotificationService } from '../../notifications/booking-notification.service';
import { BusinessService } from '../../business/business.service';
import { TimeZoneService } from '../../common/services/timezone.service';
import { Booking } from '../entities/booking.entity';
import { NotificationType } from '../../notifications/enum';
import { BookingStatus } from '../enum/booking.enum';

describe('Booking Notification Integration', () => {
  let service: BookingsService;
  let notificationService: BookingNotificationService;
  let bookingRepository: Repository<Booking>;

  const mockBookingRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    findAndCount: jest.fn(),
    count: jest.fn(),
    createQueryBuilder: jest.fn(() => ({
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      limit: jest.fn().mockReturnThis(),
      offset: jest.fn().mockReturnThis(),
      getMany: jest.fn(),
      getCount: jest.fn(),
    })),
  };

  const mockNotificationService = {
    notifyBusinessUsers: jest.fn(),
    notifyBookingCreated: jest.fn(),
    notifyBookingCancelled: jest.fn(),
    notifyBookingUpdated: jest.fn(),
    notifyBookingReminder: jest.fn(),
  };

  const mockBusinessService = {
    findBySlug: jest.fn(),
  };

  const mockTimeZoneService = {
    getBusinessTimeZone: jest.fn(),
    convertFromUTC: jest.fn(),
    convertToUTC: jest.fn(),
    validateTimeZone: jest.fn(),
    getTimeZoneAbbreviation: jest.fn(),
    getTimeZoneOffset: jest.fn(),
    isDSTTransition: jest.fn(),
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
          provide: BookingNotificationService,
          useValue: mockNotificationService,
        },
        {
          provide: BusinessService,
          useValue: mockBusinessService,
        },
        {
          provide: TimeZoneService,
          useValue: mockTimeZoneService,
        },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
    notificationService = module.get<BookingNotificationService>(
      BookingNotificationService,
    );
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('createPublicBooking', () => {
    it('should create booking and send notification to business users', async () => {
      // Arrange
      const mockBusiness = {
        id: 'business-1',
        name: 'Test Business',
        timeZone: 'America/New_York',
      };

      const mockBookingStartTime = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
      const mockBookingEndTime = new Date(
        mockBookingStartTime.getTime() + 60 * 60 * 1000,
      ); // 1 hour after start

      const mockBooking = {
        id: 'booking-1',
        businessId: 'business-1',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        startTime: mockBookingStartTime,
        endTime: mockBookingEndTime,
        status: BookingStatus.APPROVED,
      };

      const mockBookingWithService = {
        ...mockBooking,
        service: {
          id: 'service-1',
          name: 'Test Service',
        },
      };

      const futureDate = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
      const endDate = new Date(futureDate.getTime() + 60 * 60 * 1000); // 1 hour after start

      const createBookingDto = {
        businessId: 'business-1',
        serviceId: 'service-1',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        customerPhone: '+1234567890',
        startTime: futureDate.toISOString(),
        endTime: endDate.toISOString(),
      };

      mockBusinessService.findBySlug.mockResolvedValue(mockBusiness);
      mockBookingRepository.create.mockReturnValue(mockBooking);
      mockBookingRepository.save.mockResolvedValue(mockBooking);
      mockBookingRepository.findOne.mockResolvedValue(mockBookingWithService);
      mockBookingRepository.createQueryBuilder.mockReturnValue({
        leftJoinAndSelect: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        offset: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
        getCount: jest.fn().mockResolvedValue(0),
      });
      mockTimeZoneService.getBusinessTimeZone.mockResolvedValue(
        'America/New_York',
      );
      mockTimeZoneService.convertFromUTC.mockReturnValue(
        new Date('2024-01-15T05:00:00'),
      );
      mockTimeZoneService.getTimeZoneAbbreviation.mockReturnValue('EST');
      mockTimeZoneService.getTimeZoneOffset.mockReturnValue(-5);
      mockTimeZoneService.isDSTTransition.mockReturnValue(false);

      // Act
      await service.createPublicBooking('test-business', createBookingDto);

      // Assert
      expect(mockNotificationService.notifyBusinessUsers).toHaveBeenCalledWith(
        {
          bookingId: 'booking-1',
          businessId: 'business-1',
          customerId: undefined,
          customerName: 'John Doe',
          serviceName: 'Test Service',
          appointmentTime: expect.any(String),
          bookingReference: expect.any(String),
        },
        NotificationType.BOOKING_CREATED,
      );
    });
  });

  describe('updateStatus', () => {
    it('should update booking status and send notification when status changes', async () => {
      // Arrange
      const mockBooking = {
        id: 'booking-1',
        businessId: 'business-1',
        customerName: 'John Doe',
        status: BookingStatus.PENDING,
        service: {
          id: 'service-1',
          name: 'Test Service',
        },
        startTime: new Date('2024-01-15T10:00:00Z'),
      };

      const updatedBooking = {
        ...mockBooking,
        status: BookingStatus.APPROVED,
      };

      mockBookingRepository.findOne.mockResolvedValue(mockBooking);
      mockBookingRepository.save.mockResolvedValue(updatedBooking);

      // Act
      await service.updateStatus('booking-1', {
        status: BookingStatus.APPROVED,
      });

      // Assert
      expect(mockNotificationService.notifyBusinessUsers).toHaveBeenCalledWith(
        {
          bookingId: 'booking-1',
          businessId: 'business-1',
          customerId: undefined,
          customerName: 'John Doe',
          serviceName: 'Test Service',
          appointmentTime: expect.any(String),
          bookingReference: expect.any(String),
          oldStatus: BookingStatus.PENDING,
          newStatus: BookingStatus.APPROVED,
        },
        NotificationType.BOOKING_UPDATED,
      );
    });

    it('should not send notification when status does not change', async () => {
      // Arrange
      const mockBooking = {
        id: 'booking-1',
        businessId: 'business-1',
        customerName: 'John Doe',
        status: BookingStatus.APPROVED,
        service: {
          id: 'service-1',
          name: 'Test Service',
        },
      };

      mockBookingRepository.findOne.mockResolvedValue(mockBooking);
      mockBookingRepository.save.mockResolvedValue(mockBooking);

      // Act
      await service.updateStatus('booking-1', {
        status: BookingStatus.APPROVED,
      });

      // Assert
      expect(
        mockNotificationService.notifyBusinessUsers,
      ).not.toHaveBeenCalled();
    });
  });

  describe('cancelBookingEmergency', () => {
    it('should cancel booking and send cancellation notification', async () => {
      // Arrange
      const mockBooking = {
        id: 'booking-1',
        businessId: 'business-1',
        customerName: 'John Doe',
        status: BookingStatus.APPROVED,
        startTime: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
        service: {
          id: 'service-1',
          name: 'Test Service',
        },
        user: { id: 'user-1' },
      };

      const cancelledBooking = {
        ...mockBooking,
        status: BookingStatus.CANCELLED,
      };

      mockBookingRepository.findOne
        .mockResolvedValueOnce(mockBooking) // For eligibility check
        .mockResolvedValueOnce(mockBooking); // For cancellation
      mockBookingRepository.save.mockResolvedValue(cancelledBooking);
      mockTimeZoneService.convertFromUTC.mockReturnValue(new Date());

      // Act
      const result = await service.cancelBookingEmergency(
        'booking-1',
        'user-1',
        'Emergency cancellation',
      );

      // Assert
      expect(result.success).toBe(true);
      expect(mockNotificationService.notifyBusinessUsers).toHaveBeenCalledWith(
        {
          bookingId: 'booking-1',
          businessId: 'business-1',
          customerId: undefined,
          customerName: 'John Doe',
          serviceName: 'Test Service',
          appointmentTime: expect.any(String),
          bookingReference: expect.any(String),
          cancellationReason: 'Emergency cancellation',
        },
        NotificationType.BOOKING_CANCELLATION,
      );
    });
  });
});
