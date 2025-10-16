import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BusinessService } from './business.service';
import { Business } from './entities/business.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { Service } from '../services/entities/service.entity';
import { Availability } from '../availability/entities/availability.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';

describe('BusinessService', () => {
  let service: BusinessService;
  let businessRepository: Repository<Business>;
  let bookingRepository: Repository<Booking>;
  let serviceRepository: Repository<Service>;
  let availabilityRepository: Repository<Availability>;
  let subAccountRepository: Repository<SubAccount>;

  const mockRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
    delete: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessService,
        {
          provide: getRepositoryToken(Business),
          useValue: mockRepository,
        },
        {
          provide: getRepositoryToken(Booking),
          useValue: mockRepository,
        },
        {
          provide: getRepositoryToken(Service),
          useValue: mockRepository,
        },
        {
          provide: getRepositoryToken(Availability),
          useValue: mockRepository,
        },
        {
          provide: getRepositoryToken(SubAccount),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<BusinessService>(BusinessService);
    businessRepository = module.get<Repository<Business>>(
      getRepositoryToken(Business),
    );
    bookingRepository = module.get<Repository<Booking>>(
      getRepositoryToken(Booking),
    );
    serviceRepository = module.get<Repository<Service>>(
      getRepositoryToken(Service),
    );
    availabilityRepository = module.get<Repository<Availability>>(
      getRepositoryToken(Availability),
    );
    subAccountRepository = module.get<Repository<SubAccount>>(
      getRepositoryToken(SubAccount),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('remove', () => {
    it('should cascade delete all related data when removing a business', async () => {
      const businessId = 'test-business-id';
      const mockBusiness = { id: businessId, name: 'Test Business' };

      mockRepository.findOne.mockResolvedValue(mockBusiness);
      mockRepository.remove.mockResolvedValue(mockBusiness);
      mockRepository.delete.mockResolvedValue({ affected: 1 });

      await service.remove(businessId);

      // Verify business was found
      expect(businessRepository.findOne).toHaveBeenCalledWith({
        where: { id: businessId },
      });

      // Verify cascade deletes were called in correct order
      expect(bookingRepository.delete).toHaveBeenCalledWith({ businessId });
      expect(serviceRepository.delete).toHaveBeenCalledWith({ businessId });
      expect(availabilityRepository.delete).toHaveBeenCalledWith({
        businessId,
      });
      expect(subAccountRepository.delete).toHaveBeenCalledWith({ businessId });

      // Verify business was removed last
      expect(businessRepository.remove).toHaveBeenCalledWith(mockBusiness);
    });
  });

  describe('removeByOwner', () => {
    it('should cascade delete all related data when removing a business by owner', async () => {
      const businessId = 'test-business-id';
      const ownerId = 'test-owner-id';
      const mockBusiness = { id: businessId, ownerId, name: 'Test Business' };

      mockRepository.findOne.mockResolvedValue(mockBusiness);
      mockRepository.remove.mockResolvedValue(mockBusiness);
      mockRepository.delete.mockResolvedValue({ affected: 1 });

      await service.removeByOwner(businessId, ownerId);

      // Verify business was found with owner check
      expect(businessRepository.findOne).toHaveBeenCalledWith({
        where: { id: businessId, ownerId },
        withDeleted: true,
      });

      // Verify cascade deletes were called
      expect(bookingRepository.delete).toHaveBeenCalledWith({ businessId });
      expect(serviceRepository.delete).toHaveBeenCalledWith({ businessId });
      expect(availabilityRepository.delete).toHaveBeenCalledWith({
        businessId,
      });
      expect(subAccountRepository.delete).toHaveBeenCalledWith({ businessId });

      // Verify business was removed
      expect(businessRepository.remove).toHaveBeenCalledWith(mockBusiness);
    });
  });
});
