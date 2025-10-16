import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ScheduleService } from '../schedule.service';
import { Service } from '../../services/entities/service.entity';
import { Booking } from '../../bookings/entities/booking.entity';
import { Availability } from '../../availability/entities/availability.entity';
import { Business } from '../../business/entities/business.entity';
import { BookingStatus } from '../../bookings/enum/booking.enum';
import { ServicePaymentOption } from '../../services/enum/service.enum';
import { TimeZoneService } from '../../common/services/timezone.service';

describe('ScheduleService - Default Date Behavior', () => {
  let service: ScheduleService;
  let serviceRepository: Repository<Service>;
  let bookingRepository: Repository<Booking>;
  let availabilityRepository: Repository<Availability>;
  let businessRepository: Repository<Business>;

  const mockService = {
    id: 'service-123',
    businessId: 'business-123',
    name: 'Test Service',
    description: 'Test Description',
    durationMin: 60,
    paymentOption: ServicePaymentOption.PREPAID,
    price: 100,
    capacity: 2,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockAvailability = [
    {
      id: 'avail-1',
      businessId: 'business-123',
      dayOfWeek: 1, // Monday
      openTime: '09:00',
      closeTime: '17:00',
      isClosed: false,
    },
    {
      id: 'avail-2',
      businessId: 'business-123',
      dayOfWeek: 2, // Tuesday
      openTime: '09:00',
      closeTime: '17:00',
      isClosed: false,
    },
    {
      id: 'avail-3',
      businessId: 'business-123',
      dayOfWeek: 6, // Saturday
      openTime: '09:00',
      closeTime: '17:00',
      isClosed: true, // Closed
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleService,
        {
          provide: getRepositoryToken(Service),
          useClass: Repository,
        },
        {
          provide: getRepositoryToken(Booking),
          useClass: Repository,
        },
        {
          provide: getRepositoryToken(Availability),
          useClass: Repository,
        },
        {
          provide: getRepositoryToken(Business),
          useClass: Repository,
        },
        {
          provide: TimeZoneService,
          useValue: {
            getBusinessTimeZone: jest.fn().mockResolvedValue('UTC'),
            validateTimeZone: jest.fn().mockReturnValue(true),
            convertToUTC: jest.fn().mockImplementation((date) => date),
            convertFromUTC: jest.fn().mockImplementation((date) => date),
            getTimeZoneAbbreviation: jest.fn().mockReturnValue('UTC'),
          },
        },
      ],
    }).compile();

    service = module.get<ScheduleService>(ScheduleService);
    serviceRepository = module.get<Repository<Service>>(
      getRepositoryToken(Service),
    );
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );
    availabilityRepository = module.get<Repository<Availability>>(
      getRepositoryToken(Availability),
    );
    businessRepository = module.get<Repository<Business>>(
      getRepositoryToken(Business),
    );

    // Mock repository methods
    jest
      .spyOn(serviceRepository, 'findOne')
      .mockResolvedValue(mockService as Service);
    jest
      .spyOn(availabilityRepository, 'find')
      .mockResolvedValue(mockAvailability as Availability[]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('calculateAvailableSlots with filterPastSlots', () => {
    beforeEach(() => {
      // Mock current time to Monday 2:30 PM
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2024-01-15T14:30:00Z')); // Monday 2:30 PM
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should filter past slots when filterPastSlots is true and date is today', async () => {
      // Mock no existing bookings
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const today = new Date('2024-01-15'); // Monday
      const slots = await service.calculateAvailableSlots(
        'business-123',
        'service-123',
        today,
        today,
        true, // filterPastSlots = true
      );

      // Should only return slots from the next full hour (3:00 PM) onwards
      // Current time is 2:30 PM, so next hour is 3:00 PM
      const nextHourCutoff = new Date('2024-01-15T15:00:00Z'); // 3:00 PM
      const futureSlots = slots.filter(
        (slot) => slot.startTime >= nextHourCutoff,
      );

      expect(slots.length).toBe(futureSlots.length);
      expect(slots.every((slot) => slot.startTime >= nextHourCutoff)).toBe(
        true,
      );

      // Verify no slots before 3:00 PM are included
      const pastSlots = slots.filter((slot) => slot.startTime < nextHourCutoff);
      expect(pastSlots.length).toBe(0);
    });

    it('should not filter slots when filterPastSlots is false', async () => {
      // Mock no existing bookings
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const today = new Date('2024-01-15'); // Monday
      const slots = await service.calculateAvailableSlots(
        'business-123',
        'service-123',
        today,
        today,
        false, // filterPastSlots = false
      );

      // Should return all available slots for the day, including past ones
      const morningSlots = slots.filter(
        (slot) => slot.startTime.getHours() < 14,
      );
      expect(morningSlots.length).toBeGreaterThan(0);
    });

    it('should not filter slots for future dates even when filterPastSlots is true', async () => {
      // Mock no existing bookings
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const tomorrow = new Date('2024-01-16'); // Tuesday
      const slots = await service.calculateAvailableSlots(
        'business-123',
        'service-123',
        tomorrow,
        tomorrow,
        true, // filterPastSlots = true
      );

      // Should return all available slots for future date
      const morningSlots = slots.filter(
        (slot) => slot.startTime.getHours() === 9,
      );
      expect(morningSlots.length).toBeGreaterThan(0);
    });

    it('should handle slots at the boundary of current time', async () => {
      // Set current time to exactly 3:00 PM
      jest.setSystemTime(new Date('2024-01-15T15:00:00Z')); // Monday 3:00 PM

      // Mock no existing bookings
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const today = new Date('2024-01-15'); // Monday
      const slots = await service.calculateAvailableSlots(
        'business-123',
        'service-123',
        today,
        today,
        true, // filterPastSlots = true
      );

      // Should not include slots that start at or before 3:00 PM
      const currentOrPastSlots = slots.filter(
        (slot) => slot.startTime <= new Date(),
      );
      expect(currentOrPastSlots.length).toBe(0);
    });

    it('should respect existing bookings when filtering slots', async () => {
      // Mock existing booking at 4:00 PM
      const existingBooking = {
        id: 'booking-123',
        businessId: 'business-123',
        serviceId: 'service-123',
        startTime: new Date('2024-01-15T16:00:00Z'), // 4:00 PM
        endTime: new Date('2024-01-15T17:00:00Z'), // 5:00 PM
        status: BookingStatus.APPROVED,
      };

      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([existingBooking]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const today = new Date('2024-01-15'); // Monday
      const slots = await service.calculateAvailableSlots(
        'business-123',
        'service-123',
        today,
        today,
        true, // filterPastSlots = true
      );

      // Should filter past slots AND respect capacity constraints
      const fourPMSlot = slots.find(
        (slot) =>
          slot.startTime.getHours() === 16 && slot.startTime.getMinutes() === 0,
      );

      if (fourPMSlot) {
        // Service capacity is 2, one booking exists, so available capacity should be 1
        expect(fourPMSlot.availableCapacity).toBe(1);
        expect(fourPMSlot.totalCapacity).toBe(2);
      }
    });
  });

  describe('date range validation', () => {
    it('should validate that booking date is not in the past', async () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      await expect(
        service.calculateAvailableSlots(
          'business-123',
          'service-123',
          yesterday,
        ),
      ).rejects.toThrow('Booking date cannot be in the past');
    });

    it('should validate that booking date is not more than 2 weeks in future', async () => {
      const farFuture = new Date();
      farFuture.setDate(farFuture.getDate() + 15); // 15 days in future

      await expect(
        service.calculateAvailableSlots(
          'business-123',
          'service-123',
          farFuture,
        ),
      ).rejects.toThrow(
        'Booking date cannot be more than 2 weeks in the future',
      );
    });

    it('should accept dates within valid range', async () => {
      // Mock no existing bookings
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const validDate = new Date();
      validDate.setDate(validDate.getDate() + 7); // 1 week in future

      await expect(
        service.calculateAvailableSlots(
          'business-123',
          'service-123',
          validDate,
        ),
      ).resolves.toBeDefined();
    });

    it('should accept today as valid date', async () => {
      // Mock no existing bookings
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const today = new Date();

      await expect(
        service.calculateAvailableSlots('business-123', 'service-123', today),
      ).resolves.toBeDefined();
    });

    it('should accept exactly 2 weeks from today', async () => {
      // Mock no existing bookings
      const mockQueryBuilder = {
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([]),
      };
      jest
        .spyOn(bookingRepository, 'createQueryBuilder')
        .mockReturnValue(mockQueryBuilder as any);

      const twoWeeksFromToday = new Date();
      twoWeeksFromToday.setDate(twoWeeksFromToday.getDate() + 14);

      await expect(
        service.calculateAvailableSlots(
          'business-123',
          'service-123',
          twoWeeksFromToday,
        ),
      ).resolves.toBeDefined();
    });
  });
});
