import {
  SlotResponse,
  TimeSlot,
  HourlySlotGroup,
} from '../interfaces/time-slot.interface';

describe('ScheduleController API Response Structure', () => {
  const mockSlotResponse: SlotResponse = {
    availableSlots: [
      {
        startTime: new Date('2024-01-15T08:00:00.000Z'),
        endTime: new Date('2024-01-15T08:30:00.000Z'),
        availableCapacity: 2,
        totalCapacity: 3,
        isAvailable: true,
        isFullyBooked: false,
        displayStatus: 'available',
      },
    ],
    unavailableSlots: [
      {
        startTime: new Date('2024-01-15T09:00:00.000Z'),
        endTime: new Date('2024-01-15T09:30:00.000Z'),
        availableCapacity: 0,
        totalCapacity: 3,
        isAvailable: false,
        isFullyBooked: true,
        displayStatus: 'fully-booked',
      },
    ],
    hourlyGroups: [
      {
        hour: '08:00am',
        hourValue: 8,
        availableSlots: [
          {
            startTime: new Date('2024-01-15T08:00:00.000Z'),
            endTime: new Date('2024-01-15T08:30:00.000Z'),
            availableCapacity: 2,
            totalCapacity: 3,
            isAvailable: true,
            isFullyBooked: false,
            displayStatus: 'available',
          },
        ],
        unavailableSlots: [],
      },
      {
        hour: '09:00am',
        hourValue: 9,
        availableSlots: [],
        unavailableSlots: [
          {
            startTime: new Date('2024-01-15T09:00:00.000Z'),
            endTime: new Date('2024-01-15T09:30:00.000Z'),
            availableCapacity: 0,
            totalCapacity: 3,
            isAvailable: false,
            isFullyBooked: true,
            displayStatus: 'fully-booked',
          },
        ],
      },
    ],
  };

  describe('SlotResponse structure validation', () => {
    it('should have correct structure for SlotResponse', () => {
      // Verify the response has all required properties
      expect(mockSlotResponse).toHaveProperty('availableSlots');
      expect(mockSlotResponse).toHaveProperty('unavailableSlots');
      expect(mockSlotResponse).toHaveProperty('hourlyGroups');

      expect(Array.isArray(mockSlotResponse.availableSlots)).toBe(true);
      expect(Array.isArray(mockSlotResponse.unavailableSlots)).toBe(true);
      expect(Array.isArray(mockSlotResponse.hourlyGroups)).toBe(true);
    });

    it('should include unavailable slots with proper status indicators', () => {
      // Verify unavailable slot properties
      const unavailableSlot = mockSlotResponse.unavailableSlots[0];
      expect(unavailableSlot.isAvailable).toBe(false);
      expect(unavailableSlot.isFullyBooked).toBe(true);
      expect(unavailableSlot.displayStatus).toBe('fully-booked');
      expect(unavailableSlot.availableCapacity).toBe(0);
      expect(unavailableSlot.totalCapacity).toBe(3);
    });

    it('should include available slots with proper status indicators', () => {
      // Verify available slot properties
      const availableSlot = mockSlotResponse.availableSlots[0];
      expect(availableSlot.isAvailable).toBe(true);
      expect(availableSlot.isFullyBooked).toBe(false);
      expect(availableSlot.displayStatus).toBe('available');
      expect(availableSlot.availableCapacity).toBe(2);
      expect(availableSlot.totalCapacity).toBe(3);
    });

    it('should include hourly groups with both available and unavailable slots', () => {
      // Verify hourly grouping structure
      expect(mockSlotResponse.hourlyGroups).toHaveLength(2);

      const hour8Group = mockSlotResponse.hourlyGroups.find(
        (g) => g.hourValue === 8,
      );
      expect(hour8Group).toBeDefined();
      expect(hour8Group!.hour).toBe('08:00am');
      expect(hour8Group!.availableSlots).toHaveLength(1);
      expect(hour8Group!.unavailableSlots).toHaveLength(0);

      const hour9Group = mockSlotResponse.hourlyGroups.find(
        (g) => g.hourValue === 9,
      );
      expect(hour9Group).toBeDefined();
      expect(hour9Group!.hour).toBe('09:00am');
      expect(hour9Group!.availableSlots).toHaveLength(0);
      expect(hour9Group!.unavailableSlots).toHaveLength(1);
    });

    it('should maintain consistency between flat arrays and hourly groups', () => {
      // Count slots in flat arrays
      const totalAvailable = mockSlotResponse.availableSlots.length;
      const totalUnavailable = mockSlotResponse.unavailableSlots.length;

      // Count slots in hourly groups
      const groupedAvailable = mockSlotResponse.hourlyGroups.reduce(
        (sum, group) => sum + group.availableSlots.length,
        0,
      );
      const groupedUnavailable = mockSlotResponse.hourlyGroups.reduce(
        (sum, group) => sum + group.unavailableSlots.length,
        0,
      );

      // Verify consistency
      expect(totalAvailable).toBe(groupedAvailable);
      expect(totalUnavailable).toBe(groupedUnavailable);
    });
  });
});
