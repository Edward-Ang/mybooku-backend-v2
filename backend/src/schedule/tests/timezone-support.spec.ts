import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ScheduleService } from '../schedule.service';
import { Service } from '../../services/entities/service.entity';
import { Booking } from '../../bookings/entities/booking.entity';
import { Availability } from '../../availability/entities/availability.entity';
import { Business } from '../../business/entities/business.entity';
import { TimeZoneService } from '../../common/services/timezone.service';

describe('ScheduleService - Timezone Support', () => {
  let service: ScheduleService;
  let timeZoneService: TimeZoneService;
  let bookingRepository: Repository<Booking>;

  const mockService = {
    id: 'service-123',
    name: 'Test Service',
    durationMin: 60,
    capacity: 2,
    isActive: true,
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
  ];

  const mockBusiness = {
    id: 'business-123',
    timeZone: 'America/New_York',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ScheduleService,
        {
          provide: getRepositoryToken(Service),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Booking),
          useValue: {
            createQueryBuilder: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Availability),
          useValue: {
            find: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Business),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: TimeZoneService,
          useValue: {
            getBusinessTimeZone: jest
              .fn()
              .mockResolvedValue('America/New_York'),
            validateTimeZone: jest.fn().mockReturnValue(true),
            convertToUTC: jest.fn().mockImplementation((date) => date),
            convertFromUTC: jest.fn().mockImplementation((date) => date),
            getTimeZoneAbbreviation: jest.fn().mockReturnValue('EST'),
          },
        },
      ],
    }).compile();

    service = module.get<ScheduleService>(ScheduleService);
    timeZoneService = module.get<TimeZoneService>(TimeZoneService);

    // Setup mocks
    const serviceRepository = module.get<Repository<Service>>(
      getRepositoryToken(Service),
    );
    const availabilityRepository = module.get<Repository<Availability>>(
      getRepositoryToken(Availability),
    );
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );

    jest
      .spyOn(serviceRepository, 'findOne')
      .mockResolvedValue(mockService as any);
    jest
      .spyOn(availabilityRepository, 'find')
      .mockResolvedValue(mockAvailability as any);

    const mockQueryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    jest
      .spyOn(bookingRepository, 'createQueryBuilder')
      .mockReturnValue(mockQueryBuilder as any);
  });

  describe('calculateAvailableSlots with timezone support', () => {
    it('should accept userTimeZone parameter', async () => {
      const testDate = new Date('2025-12-15'); // Monday
      const userTimeZone = 'America/Los_Angeles';

      const result = await service.calculateAvailableSlots(
        'business-123',
        'service-123',
        testDate,
        testDate,
        false,
        userTimeZone,
      );

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });

    it('should work without userTimeZone parameter (backward compatibility)', async () => {
      const testDate = new Date('2025-12-15'); // Monday

      const result = await service.calculateAvailableSlots(
        'business-123',
        'service-123',
        testDate,
        testDate,
        false,
      );

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('calculateAvailableSlotsWithTimeZone', () => {
    it('should return timezone-aware slots', async () => {
      const testDate = new Date('2025-12-15'); // Monday
      const userTimeZone = 'America/Los_Angeles';

      const result = await service.calculateAvailableSlotsWithTimeZone(
        'business-123',
        'service-123',
        testDate,
        testDate,
        false,
        userTimeZone,
      );

      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);

      if (result.length > 0) {
        const slot = result[0];
        expect(slot).toHaveProperty('businessTimeZone');
        expect(slot).toHaveProperty('userTimeZone');
        expect(slot).toHaveProperty('displayTimes');
        expect(slot.displayTimes).toHaveProperty('startTime');
        expect(slot.displayTimes).toHaveProperty('endTime');
        expect(slot.displayTimes).toHaveProperty('timeZoneAbbr');
      }
    });
  });

  describe('calculateAllSlotsWithTimeZone', () => {
    it('should return timezone-aware slot response', async () => {
      const testDate = new Date('2025-12-15'); // Monday
      const userTimeZone = 'America/Los_Angeles';

      const result = await service.calculateAllSlotsWithTimeZone(
        'business-123',
        'service-123',
        testDate,
        testDate,
        false,
        userTimeZone,
      );

      expect(result).toBeDefined();
      expect(result).toHaveProperty('availableSlots');
      expect(result).toHaveProperty('unavailableSlots');
      expect(result).toHaveProperty('hourlyGroups');
      expect(result).toHaveProperty('businessTimeZone');
      expect(result).toHaveProperty('userTimeZone');
      expect(result.businessTimeZone).toBe('America/New_York');
      expect(result.userTimeZone).toBe(userTimeZone);
    });
  });

  describe('createStaffBooking with timezone support', () => {
    it('should accept userTimeZone parameter', async () => {
      const bookingData = {
        businessId: 'business-123',
        serviceId: 'service-123',
        customerName: 'Test Customer',
        customerEmail: 'test@example.com',
        customerPhone: '123-456-7890',
        startTime: '2025-12-15T10:00:00Z',
        endTime: '2025-12-15T11:00:00Z',
      };
      const userTimeZone = 'America/Los_Angeles';

      // Mock the booking repository methods
      jest.spyOn(bookingRepository, 'create').mockReturnValue({} as any);
      jest.spyOn(bookingRepository, 'save').mockResolvedValue({} as any);

      // Mock the checkSlotCapacity method
      jest.spyOn(service as any, 'checkSlotCapacity').mockResolvedValue(true);

      const result = await service.createStaffBooking(
        'business-123',
        bookingData,
        userTimeZone,
      );

      expect(result).toBeDefined();
      expect(timeZoneService.validateTimeZone).toHaveBeenCalledWith(
        userTimeZone,
      );
    });

    it('should work without userTimeZone parameter (backward compatibility)', async () => {
      const bookingData = {
        businessId: 'business-123',
        serviceId: 'service-123',
        customerName: 'Test Customer',
        customerEmail: 'test@example.com',
        customerPhone: '123-456-7890',
        startTime: '2025-12-15T10:00:00Z',
        endTime: '2025-12-15T11:00:00Z',
      };

      // Mock the booking repository methods
      jest.spyOn(bookingRepository, 'create').mockReturnValue({} as any);
      jest.spyOn(bookingRepository, 'save').mockResolvedValue({} as any);

      // Mock the checkSlotCapacity method
      jest.spyOn(service as any, 'checkSlotCapacity').mockResolvedValue(true);

      const result = await service.createStaffBooking(
        'business-123',
        bookingData,
      );

      expect(result).toBeDefined();
    });
  });
});
