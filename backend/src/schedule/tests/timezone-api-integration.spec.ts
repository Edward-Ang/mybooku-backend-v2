import { Test, TestingModule } from '@nestjs/testing';
import { ScheduleController } from '../schedule.controller';
import { ScheduleService } from '../schedule.service';
import { TimeZoneService } from '../../common/services/timezone.service';
import { SlotQueryDto } from '../dto/slot-query.dto';
import { StaffCreateBookingDto } from '../dto/staff-create-booking.dto';
import { ServiceIdParamDto } from '../dto/service-id-param.dto';
import { IdParamDto } from '../../common/dtos/id-param.dto';
import { BadRequestException } from '@nestjs/common';

describe('ScheduleController - Timezone API Integration', () => {
  let controller: ScheduleController;
  let scheduleService: jest.Mocked<ScheduleService>;
  let timeZoneService: jest.Mocked<TimeZoneService>;

  const mockBusinessId = 'business-123';
  const mockServiceId = 'service-456';
  const mockUserTimeZone = 'America/New_York';

  beforeEach(async () => {
    const mockScheduleService = {
      calculateAllSlots: jest.fn(),
      calculateAllSlotsWithTimeZone: jest.fn(),
      calculateAvailableSlots: jest.fn(),
      createStaffBooking: jest.fn(),
    };

    const mockTimeZoneService = {
      validateTimeZone: jest.fn(),
      getBusinessTimeZone: jest.fn(),
      convertToUTC: jest.fn(),
      convertFromUTC: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ScheduleController],
      providers: [
        {
          provide: ScheduleService,
          useValue: mockScheduleService,
        },
        {
          provide: TimeZoneService,
          useValue: mockTimeZoneService,
        },
      ],
    }).compile();

    controller = module.get<ScheduleController>(ScheduleController);
    scheduleService = module.get(ScheduleService);
    timeZoneService = module.get(TimeZoneService);
  });

  describe('getAllSlots', () => {
    const params: ServiceIdParamDto = {
      id: mockBusinessId,
      serviceId: mockServiceId,
    };

    it('should call calculateAllSlotsWithTimeZone when userTimeZone is provided', async () => {
      const query: SlotQueryDto = {
        startDate: '2025-01-20',
        userTimeZone: mockUserTimeZone,
      };

      const mockResponse = {
        availableSlots: [],
        unavailableSlots: [],
        hourlyGroups: [],
        businessTimeZone: 'UTC',
        userTimeZone: mockUserTimeZone,
      };

      scheduleService.calculateAllSlotsWithTimeZone.mockResolvedValue(
        mockResponse,
      );

      const result = await controller.getAllSlots(params, query);

      expect(
        scheduleService.calculateAllSlotsWithTimeZone,
      ).toHaveBeenCalledWith(
        mockBusinessId,
        mockServiceId,
        new Date('2025-01-20'),
        undefined,
        undefined,
        mockUserTimeZone,
      );
      expect(scheduleService.calculateAllSlots).not.toHaveBeenCalled();
      expect(result).toEqual(mockResponse);
    });

    it('should call calculateAllSlots when userTimeZone is not provided', async () => {
      const query: SlotQueryDto = {
        startDate: '2025-01-20',
      };

      const mockResponse = {
        availableSlots: [],
        unavailableSlots: [],
        hourlyGroups: [],
      };

      scheduleService.calculateAllSlots.mockResolvedValue(mockResponse);

      const result = await controller.getAllSlots(params, query);

      expect(scheduleService.calculateAllSlots).toHaveBeenCalledWith(
        mockBusinessId,
        mockServiceId,
        new Date('2025-01-20'),
        undefined,
        undefined,
      );
      expect(
        scheduleService.calculateAllSlotsWithTimeZone,
      ).not.toHaveBeenCalled();
      expect(result).toEqual(mockResponse);
    });

    it('should handle endDate and filterPastSlots parameters with timezone', async () => {
      const query: SlotQueryDto = {
        startDate: '2025-01-20',
        endDate: '2025-01-21',
        filterPastSlots: true,
        userTimeZone: mockUserTimeZone,
      };

      scheduleService.calculateAllSlotsWithTimeZone.mockResolvedValue({
        availableSlots: [],
        unavailableSlots: [],
        hourlyGroups: [],
        businessTimeZone: 'UTC',
        userTimeZone: mockUserTimeZone,
      });

      await controller.getAllSlots(params, query);

      expect(
        scheduleService.calculateAllSlotsWithTimeZone,
      ).toHaveBeenCalledWith(
        mockBusinessId,
        mockServiceId,
        new Date('2025-01-20'),
        new Date('2025-01-21'),
        true,
        mockUserTimeZone,
      );
    });
  });

  describe('getAvailableSlots', () => {
    const params: ServiceIdParamDto = {
      id: mockBusinessId,
      serviceId: mockServiceId,
    };

    it('should pass userTimeZone to calculateAvailableSlots', async () => {
      const query: SlotQueryDto = {
        startDate: '2025-01-20',
        userTimeZone: mockUserTimeZone,
      };

      const mockSlots = [
        {
          startTime: new Date('2025-01-20T10:00:00Z'),
          endTime: new Date('2025-01-20T11:00:00Z'),
          availableCapacity: 1,
          totalCapacity: 1,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available' as const,
        },
      ];

      scheduleService.calculateAvailableSlots.mockResolvedValue(mockSlots);

      const result = await controller.getAvailableSlots(params, query);

      expect(scheduleService.calculateAvailableSlots).toHaveBeenCalledWith(
        mockBusinessId,
        mockServiceId,
        new Date('2025-01-20'),
        undefined,
        undefined,
        mockUserTimeZone,
      );
      expect(result).toEqual(mockSlots);
    });

    it('should handle undefined userTimeZone', async () => {
      const query: SlotQueryDto = {
        startDate: '2025-01-20',
      };

      scheduleService.calculateAvailableSlots.mockResolvedValue([]);

      await controller.getAvailableSlots(params, query);

      expect(scheduleService.calculateAvailableSlots).toHaveBeenCalledWith(
        mockBusinessId,
        mockServiceId,
        new Date('2025-01-20'),
        undefined,
        undefined,
        undefined,
      );
    });
  });

  describe('createStaffBooking', () => {
    const params: IdParamDto = {
      id: mockBusinessId,
    };

    it('should pass userTimeZone to createStaffBooking', async () => {
      const createBookingDto: StaffCreateBookingDto = {
        businessId: mockBusinessId,
        serviceId: mockServiceId,
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        customerPhone: '+1234567890',
        startTime: '2025-01-20T10:00:00Z',
        endTime: '2025-01-20T11:00:00Z',
        userTimeZone: mockUserTimeZone,
      };

      const mockBooking = {
        id: 'booking-123',
        ...createBookingDto,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      scheduleService.createStaffBooking.mockResolvedValue(mockBooking as any);

      const result = await controller.createStaffBooking(
        params,
        createBookingDto,
      );

      expect(scheduleService.createStaffBooking).toHaveBeenCalledWith(
        mockBusinessId,
        createBookingDto,
        mockUserTimeZone,
      );
      expect(result).toEqual(mockBooking);
    });

    it('should handle undefined userTimeZone in booking creation', async () => {
      const createBookingDto: StaffCreateBookingDto = {
        businessId: mockBusinessId,
        serviceId: mockServiceId,
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        customerPhone: '+1234567890',
        startTime: '2025-01-20T10:00:00Z',
        endTime: '2025-01-20T11:00:00Z',
      };

      scheduleService.createStaffBooking.mockResolvedValue({} as any);

      await controller.createStaffBooking(params, createBookingDto);

      expect(scheduleService.createStaffBooking).toHaveBeenCalledWith(
        mockBusinessId,
        createBookingDto,
        undefined,
      );
    });
  });
});
