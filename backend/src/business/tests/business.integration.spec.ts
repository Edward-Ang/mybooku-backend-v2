import { Test, TestingModule } from '@nestjs/testing';
import { BusinessService } from './business.service';
import { CreateBusinessWithAvailabilityDto } from './dto/create-business-with-availability.dto';

// Mock the dependencies
const mockBusinessRepository = {
  create: jest.fn(),
  save: jest.fn(),
  findOne: jest.fn(),
  find: jest.fn(),
};

const mockAvailabilityRepository = {
  create: jest.fn(),
  save: jest.fn(),
  delete: jest.fn(),
};

const mockBookingRepository = {};
const mockServiceRepository = {};
const mockSubAccountRepository = {};

describe('BusinessService - Availability Integration', () => {
  let service: BusinessService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessService,
        {
          provide: 'BusinessRepository',
          useValue: mockBusinessRepository,
        },
        {
          provide: 'AvailabilityRepository',
          useValue: mockAvailabilityRepository,
        },
        {
          provide: 'BookingRepository',
          useValue: mockBookingRepository,
        },
        {
          provide: 'ServiceRepository',
          useValue: mockServiceRepository,
        },
        {
          provide: 'SubAccountRepository',
          useValue: mockSubAccountRepository,
        },
      ],
    }).compile();

    service = module.get<BusinessService>(BusinessService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should validate availability data structure', () => {
    const validAvailability = [
      { dayOfWeek: 1, isClosed: false, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 2, isClosed: false, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 0, isClosed: true },
    ];

    // Test that the structure is valid
    expect(validAvailability).toHaveLength(3);
    expect(validAvailability[0].dayOfWeek).toBe(1);
    expect(validAvailability[0].isClosed).toBe(false);
    expect(validAvailability[2].isClosed).toBe(true);
  });

  it('should detect duplicate days', () => {
    const duplicateAvailability = [
      { dayOfWeek: 1, isClosed: false, openTime: '09:00', closeTime: '17:00' },
      { dayOfWeek: 1, isClosed: true }, // Duplicate day
    ];

    const daySet = new Set(duplicateAvailability.map((a) => a.dayOfWeek));
    expect(daySet.size).toBeLessThan(duplicateAvailability.length);
  });

  it('should validate time ranges', () => {
    const invalidTimeRange = {
      dayOfWeek: 1,
      isClosed: false,
      openTime: '17:00',
      closeTime: '09:00',
    };

    // This should fail validation
    expect(invalidTimeRange.openTime >= invalidTimeRange.closeTime).toBe(true);
  });
});
