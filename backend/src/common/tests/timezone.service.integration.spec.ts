import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  TimeZoneService,
  InvalidTimeZoneError,
} from '../services/timezone.service';
import { Business } from '../../business/entities/business.entity';
import { User } from '../../users/entities/user.entity';

describe('TimeZoneService - Integration', () => {
  let service: TimeZoneService;
  let mockBusinessRepository: jest.Mocked<Repository<Business>>;
  let mockUserRepository: jest.Mocked<Repository<User>>;

  beforeEach(async () => {
    const mockBusinessRepo = {
      findOne: jest.fn(),
    };

    const mockUserRepo = {
      findOne: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimeZoneService,
        {
          provide: getRepositoryToken(Business),
          useValue: mockBusinessRepo,
        },
        {
          provide: getRepositoryToken(User),
          useValue: mockUserRepo,
        },
      ],
    }).compile();

    service = module.get<TimeZoneService>(TimeZoneService);
    mockBusinessRepository = module.get(getRepositoryToken(Business));
    mockUserRepository = module.get(getRepositoryToken(User));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Core functionality inheritance', () => {
    it('should inherit core timezone conversion methods', () => {
      const utcTime = new Date('2025-01-15T19:30:00Z');
      const result = service.convertFromUTC(utcTime, 'America/New_York');

      expect(result.getHours()).toBe(14); // 2 PM EST
      expect(result.getMinutes()).toBe(30);
    });

    it('should inherit timezone validation', () => {
      expect(service.validateTimeZone('America/New_York')).toBe(true);
      expect(() => service.validateTimeZone('Invalid/Timezone')).toThrow(
        InvalidTimeZoneError,
      );
    });

    it('should inherit supported timezones list', () => {
      const timezones = service.getSupportedTimeZones();
      expect(timezones).toContain('UTC');
      expect(timezones).toContain('America/New_York');
    });
  });

  describe('getBusinessTimeZone', () => {
    it('should return business timezone from repository', async () => {
      const mockBusiness = { timeZone: 'America/New_York' } as Business;
      mockBusinessRepository.findOne.mockResolvedValue(mockBusiness);

      const result = await service.getBusinessTimeZone('business-1');

      expect(result).toBe('America/New_York');
      expect(mockBusinessRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'business-1' },
        select: ['timeZone'],
      });
    });

    it('should return UTC as fallback when business timezone is null', async () => {
      const mockBusiness = { timeZone: null } as unknown as Business;
      mockBusinessRepository.findOne.mockResolvedValue(mockBusiness);

      const result = await service.getBusinessTimeZone('business-1');

      expect(result).toBe('UTC');
    });

    it('should throw NotFoundException when business not found', async () => {
      mockBusinessRepository.findOne.mockResolvedValue(null);

      await expect(service.getBusinessTimeZone('nonexistent')).rejects.toThrow(
        'Business not found',
      );
    });
  });

  describe('convertToBusinessTime', () => {
    it('should convert UTC to business local time', async () => {
      const mockBusiness = { timeZone: 'America/New_York' } as Business;
      mockBusinessRepository.findOne.mockResolvedValue(mockBusiness);

      const utcTime = new Date('2025-01-15T19:30:00Z'); // 7:30 PM UTC
      const result = await service.convertToBusinessTime(utcTime, 'business-1');

      // Should convert to EST (UTC-5)
      expect(result.getHours()).toBe(14); // 2:30 PM EST
      expect(result.getMinutes()).toBe(30);
    });
  });

  describe('convertFromBusinessTime', () => {
    it('should convert business local time to UTC', async () => {
      const mockBusiness = { timeZone: 'America/New_York' } as Business;
      mockBusinessRepository.findOne.mockResolvedValue(mockBusiness);

      const localTime = new Date('2025-01-15T14:30:00'); // 2:30 PM local
      const result = await service.convertFromBusinessTime(
        localTime,
        'business-1',
      );

      // Should convert from EST to UTC (+5 hours)
      expect(result.getUTCHours()).toBe(19); // 7:30 PM UTC
      expect(result.getUTCMinutes()).toBe(30);
    });
  });

  describe('getUserTimeZone', () => {
    it('should return user timezone from repository', async () => {
      const mockUser = { timeZone: 'Europe/London' } as User;
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.getUserTimeZone('user-1');

      expect(result).toBe('Europe/London');
      expect(mockUserRepository.findOne).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: ['timeZone'],
      });
    });

    it('should return fallback timezone when user not found', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const result = await service.getUserTimeZone(
        'nonexistent',
        'America/Chicago',
      );

      expect(result).toBe('America/Chicago');
    });

    it('should return UTC when no user ID and no fallback provided', async () => {
      const result = await service.getUserTimeZone();

      expect(result).toBe('UTC');
    });

    it('should return fallback when user timezone is null', async () => {
      const mockUser = { timeZone: null } as unknown as User;
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const result = await service.getUserTimeZone('user-1', 'America/Denver');

      expect(result).toBe('America/Denver');
    });
  });

  describe('convertToUserTime', () => {
    it('should convert UTC to user local time', async () => {
      const mockUser = { timeZone: 'Europe/London' } as User;
      mockUserRepository.findOne.mockResolvedValue(mockUser);

      const utcTime = new Date('2025-01-15T12:00:00Z'); // Noon UTC
      const result = await service.convertToUserTime(utcTime, 'user-1');

      // Should convert to GMT (UTC+0 in winter)
      expect(result.getHours()).toBe(12); // Noon GMT
    });

    it('should use fallback timezone when user not found', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const utcTime = new Date('2025-01-15T12:00:00Z'); // Noon UTC
      const result = await service.convertToUserTime(
        utcTime,
        'nonexistent',
        'America/Los_Angeles',
      );

      // Should convert to PST (UTC-8)
      expect(result.getHours()).toBe(4); // 4 AM PST
    });
  });

  describe('Error handling', () => {
    it('should throw NotFoundException when business not found', async () => {
      mockBusinessRepository.findOne.mockResolvedValue(null);

      await expect(service.getBusinessTimeZone('nonexistent')).rejects.toThrow(
        'Business not found',
      );
    });

    it('should return fallback when user not found', async () => {
      mockUserRepository.findOne.mockResolvedValue(null);

      const result = await service.getUserTimeZone(
        'nonexistent',
        'America/Chicago',
      );

      expect(result).toBe('America/Chicago');
    });
  });
});
