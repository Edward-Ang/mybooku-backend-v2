import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ScheduleService } from '../schedule.service';
import { Service } from '../../services/entities/service.entity';
import { Booking } from '../../bookings/entities/booking.entity';
import { Availability } from '../../availability/entities/availability.entity';
import { Business } from '../../business/entities/business.entity';
import { BookingStatus } from '../../bookings/enum/booking.enum';
import { TimeZoneService } from '../../common/services/timezone.service';

describe('ScheduleService - Negative Capacity Fix', () => {
  let service: ScheduleService;
  let serviceRepository: Repository<Service>;
  let bookingRepository: Repository<Booking>;
  let availabilityRepository: Repository<Availability>;
  let businessRepository: Repository<Business>;

  const mockBusiness = {
    id: 'business-123',
    timeZone: 'UTC',
    maxConcurrentBookings: 2, // Business capacity is 2
  };

  const mockService = {
    id: 'service-123',
    businessId: 'business-123',
    name: 'Test Service',
    description: 'Test Description',
    durationMin: 60,
    price: 100,
    isActive: true,
    business: mockBusiness, // Include business relation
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

  // Mock 3 existing bookings for the same time slot (more than business capacity of 2)
  const mockExistingBookings = [
    {
      id: 'booking-1',
      businessId: 'business-123',
      serviceId: 'service-123',
      startTime: new Date('2025-12-15T10:00:00Z'),
      endTime: new Date('2025-12-15T11:00:00Z'),
      status: BookingStatus.APPROVED,
    },
    {
      id: 'booking-2',
      businessId: 'business-123',
      serviceId: 'service-123',
      startTime: new Date('2025-12-15T10:00:00Z'),
      endTime: new Date('2025-12-15T11:00:00Z'),
      status: BookingStatus.APPROVED,
    },
    {
      id: 'booking-3',
      businessId: 'business-123',
      serviceId: 'service-123',
      startTime: new Date('2025-12-15T10:00:00Z'),
      endTime: new Date('2025-12-15T11:00:00Z'),
      status: BookingStatus.APPROVED,
    },
  ];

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
  });

  it('should handle negative capacity by normalizing to 0', async () => {
    // Mock service repository
    jest
      .spyOn(serviceRepository, 'findOne')
      .mockResolvedValue(mockService as any);

    // Mock availability repository
    jest
      .spyOn(availabilityRepository, 'find')
      .mockResolvedValue(mockAvailability as any);

    // Mock business repository
    jest
      .spyOn(businessRepository, 'findOne')
      .mockResolvedValue(mockBusiness as any);

    // Mock booking repository with 3 bookings (more than business capacity of 2)
    const mockQueryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue(mockExistingBookings),
    };
    jest
      .spyOn(bookingRepository, 'createQueryBuilder')
      .mockReturnValue(mockQueryBuilder as any);

    const testDate = new Date('2025-12-15'); // Monday

    const result = await service.calculateAllSlots(
      'business-123',
      'service-123',
      testDate,
      testDate,
      false,
    );

    // The main test: Check that no slot has negative capacity (this was the bug being fixed)
    const allSlots = [...result.availableSlots, ...result.unavailableSlots];
    expect(allSlots.length).toBeGreaterThan(0); // Should have some slots

    allSlots.forEach((slot) => {
      expect(slot.availableCapacity).toBeGreaterThanOrEqual(0); // This is the key test - no negative capacity
      expect(slot.totalCapacity).toBe(2);
      if (slot.availableCapacity === 0) {
        expect(slot.isFullyBooked).toBe(true);
        expect(slot.isAvailable).toBe(false);
        expect(slot.displayStatus).toBe('fully-booked');
      }
    });

    // Check hourly groups as well
    result.hourlyGroups.forEach((group) => {
      [...group.availableSlots, ...group.unavailableSlots].forEach((slot) => {
        expect(slot.availableCapacity).toBeGreaterThanOrEqual(0);
      });
    });
  });

  it('should use business maxConcurrentBookings value correctly', async () => {
    // Mock business with maxConcurrentBookings set to 10
    const customBusiness = { ...mockBusiness, maxConcurrentBookings: 10 };
    const serviceWithCustomBusiness = { ...mockService, business: customBusiness };

    jest
      .spyOn(serviceRepository, 'findOne')
      .mockResolvedValue(serviceWithCustomBusiness as any);

    jest
      .spyOn(availabilityRepository, 'find')
      .mockResolvedValue(mockAvailability as any);

    jest
      .spyOn(businessRepository, 'findOne')
      .mockResolvedValue(customBusiness as any);

    const mockQueryBuilder = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    jest
      .spyOn(bookingRepository, 'createQueryBuilder')
      .mockReturnValue(mockQueryBuilder as any);

    const testDate = new Date('2025-12-15');

    const result = await service.calculateAllSlots(
      'business-123',
      'service-123',
      testDate,
      testDate,
      false,
    );

    // System should use the business's maxConcurrentBookings value
    const allSlots = [...result.availableSlots, ...result.unavailableSlots];
    allSlots.forEach((slot) => {
      expect(slot.totalCapacity).toBe(10);
      expect(slot.availableCapacity).toBe(10);
    });
  });
});
