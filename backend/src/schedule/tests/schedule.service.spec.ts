import { BadRequestException } from '@nestjs/common';
import { TimeSlot, HourlySlotGroup } from './interfaces/time-slot.interface';

// Create a simple class to test the date validation logic
class DateValidator {
  validateDateRange(date: Date): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const maxDate = new Date(today);
    maxDate.setDate(today.getDate() + 14); // 2 weeks from today

    const dateOnly = new Date(date);
    dateOnly.setHours(0, 0, 0, 0);

    if (dateOnly < today) {
      throw new BadRequestException('Booking date cannot be in the past');
    }

    if (dateOnly > maxDate) {
      throw new BadRequestException(
        'Booking date cannot be more than 2 weeks in the future',
      );
    }
  }
}

// Create a simple class to test the hourly grouping logic
class HourlyGroupingService {
  categorizeSlotsByAvailability(slots: TimeSlot[]): {
    available: TimeSlot[];
    unavailable: TimeSlot[];
  } {
    const available: TimeSlot[] = [];
    const unavailable: TimeSlot[] = [];

    for (const slot of slots) {
      if (slot.isAvailable) {
        available.push(slot);
      } else {
        unavailable.push(slot);
      }
    }

    return { available, unavailable };
  }

  groupSlotsByHour(slots: TimeSlot[]): HourlySlotGroup[] {
    const hourGroups = new Map<number, HourlySlotGroup>();

    // Group slots by their start time hour
    for (const slot of slots) {
      const hour = slot.startTime.getHours();

      if (!hourGroups.has(hour)) {
        hourGroups.set(hour, {
          hour: this.formatHourDisplay(hour),
          hourValue: hour,
          availableSlots: [],
          unavailableSlots: [],
        });
      }

      const group = hourGroups.get(hour)!;
      if (slot.isAvailable) {
        group.availableSlots.push(slot);
      } else {
        group.unavailableSlots.push(slot);
      }
    }

    // Convert map to array and sort by hour
    return Array.from(hourGroups.values()).sort(
      (a, b) => a.hourValue - b.hourValue,
    );
  }

  formatHourDisplay(hour: number): string {
    const period = hour >= 12 ? 'pm' : 'am';
    const displayHour = hour === 0 ? 12 : hour > 12 ? hour - 12 : hour;
    const paddedHour = displayHour.toString().padStart(2, '0');
    return `${paddedHour}:00${period}`;
  }
}

describe('ScheduleService - Date Range Validation Logic', () => {
  let validator: DateValidator;

  beforeEach(() => {
    validator = new DateValidator();
  });

  describe('Date Validation Logic', () => {
    it('should accept today as a valid date', () => {
      const today = new Date();

      expect(() => validator.validateDateRange(today)).not.toThrow();
    });

    it('should accept a date within 2 weeks', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);

      expect(() => validator.validateDateRange(futureDate)).not.toThrow();
    });

    it('should accept exactly 2 weeks from today', () => {
      const maxDate = new Date();
      maxDate.setDate(maxDate.getDate() + 14);

      expect(() => validator.validateDateRange(maxDate)).not.toThrow();
    });

    it('should reject a past date', () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1);

      expect(() => validator.validateDateRange(pastDate)).toThrow(
        BadRequestException,
      );
      expect(() => validator.validateDateRange(pastDate)).toThrow(
        'Booking date cannot be in the past',
      );
    });

    it('should reject a date more than 2 weeks in the future', () => {
      const farFutureDate = new Date();
      farFutureDate.setDate(farFutureDate.getDate() + 15);

      expect(() => validator.validateDateRange(farFutureDate)).toThrow(
        BadRequestException,
      );
      expect(() => validator.validateDateRange(farFutureDate)).toThrow(
        'Booking date cannot be more than 2 weeks in the future',
      );
    });
  });

  describe('Edge Cases', () => {
    it('should handle edge case of exactly midnight today', () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      expect(() => validator.validateDateRange(today)).not.toThrow();
    });

    it('should handle edge case of exactly midnight 2 weeks from today', () => {
      const maxDate = new Date();
      maxDate.setDate(maxDate.getDate() + 14);
      maxDate.setHours(0, 0, 0, 0);

      expect(() => validator.validateDateRange(maxDate)).not.toThrow();
    });

    it('should handle different time zones by normalizing to date only', () => {
      const today = new Date();
      // Set to a different time of day
      today.setHours(15, 30, 45, 123);

      expect(() => validator.validateDateRange(today)).not.toThrow();
    });

    it('should reject date that is exactly one day before today', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      yesterday.setHours(23, 59, 59, 999); // End of yesterday

      expect(() => validator.validateDateRange(yesterday)).toThrow(
        BadRequestException,
      );
    });

    it('should reject date that is exactly one day after max allowed', () => {
      const tooFar = new Date();
      tooFar.setDate(tooFar.getDate() + 15); // One day past 2 weeks
      tooFar.setHours(0, 0, 0, 0); // Start of that day

      expect(() => validator.validateDateRange(tooFar)).toThrow(
        BadRequestException,
      );
    });
  });
});

describe('ScheduleService - Hourly Grouping Logic', () => {
  let service: HourlyGroupingService;

  beforeEach(() => {
    service = new HourlyGroupingService();
  });

  describe('formatHourDisplay', () => {
    it('should format morning hours correctly', () => {
      expect(service.formatHourDisplay(8)).toBe('08:00am');
      expect(service.formatHourDisplay(9)).toBe('09:00am');
      expect(service.formatHourDisplay(11)).toBe('11:00am');
    });

    it('should format afternoon hours correctly', () => {
      expect(service.formatHourDisplay(13)).toBe('01:00pm');
      expect(service.formatHourDisplay(14)).toBe('02:00pm');
      expect(service.formatHourDisplay(17)).toBe('05:00pm');
    });

    it('should format noon correctly', () => {
      expect(service.formatHourDisplay(12)).toBe('12:00pm');
    });

    it('should format midnight correctly', () => {
      expect(service.formatHourDisplay(0)).toBe('12:00am');
    });

    it('should format single digit hours with padding', () => {
      expect(service.formatHourDisplay(1)).toBe('01:00am');
      expect(service.formatHourDisplay(2)).toBe('02:00am');
    });
  });

  describe('categorizeSlotsByAvailability', () => {
    it('should separate available and unavailable slots correctly', () => {
      const slots: TimeSlot[] = [
        {
          startTime: new Date('2024-01-01T08:00:00'),
          endTime: new Date('2024-01-01T08:30:00'),
          availableCapacity: 2,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
        {
          startTime: new Date('2024-01-01T08:30:00'),
          endTime: new Date('2024-01-01T09:00:00'),
          availableCapacity: 0,
          totalCapacity: 3,
          isAvailable: false,
          isFullyBooked: true,
          displayStatus: 'fully-booked',
        },
        {
          startTime: new Date('2024-01-01T09:00:00'),
          endTime: new Date('2024-01-01T09:30:00'),
          availableCapacity: 1,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
      ];

      const result = service.categorizeSlotsByAvailability(slots);

      expect(result.available).toHaveLength(2);
      expect(result.unavailable).toHaveLength(1);
      expect(result.available[0].startTime.getHours()).toBe(8);
      expect(result.available[1].startTime.getHours()).toBe(9);
      expect(result.unavailable[0].startTime.getHours()).toBe(8);
      expect(result.unavailable[0].startTime.getMinutes()).toBe(30);
    });

    it('should handle all available slots', () => {
      const slots: TimeSlot[] = [
        {
          startTime: new Date('2024-01-01T08:00:00'),
          endTime: new Date('2024-01-01T08:30:00'),
          availableCapacity: 2,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
        {
          startTime: new Date('2024-01-01T09:00:00'),
          endTime: new Date('2024-01-01T09:30:00'),
          availableCapacity: 3,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
      ];

      const result = service.categorizeSlotsByAvailability(slots);

      expect(result.available).toHaveLength(2);
      expect(result.unavailable).toHaveLength(0);
    });

    it('should handle all unavailable slots', () => {
      const slots: TimeSlot[] = [
        {
          startTime: new Date('2024-01-01T08:00:00'),
          endTime: new Date('2024-01-01T08:30:00'),
          availableCapacity: 0,
          totalCapacity: 3,
          isAvailable: false,
          isFullyBooked: true,
          displayStatus: 'fully-booked',
        },
        {
          startTime: new Date('2024-01-01T09:00:00'),
          endTime: new Date('2024-01-01T09:30:00'),
          availableCapacity: 0,
          totalCapacity: 3,
          isAvailable: false,
          isFullyBooked: true,
          displayStatus: 'fully-booked',
        },
      ];

      const result = service.categorizeSlotsByAvailability(slots);

      expect(result.available).toHaveLength(0);
      expect(result.unavailable).toHaveLength(2);
    });

    it('should handle empty slots array', () => {
      const result = service.categorizeSlotsByAvailability([]);

      expect(result.available).toHaveLength(0);
      expect(result.unavailable).toHaveLength(0);
    });
  });

  describe('groupSlotsByHour', () => {
    it('should group slots by hour correctly', () => {
      const slots: TimeSlot[] = [
        {
          startTime: new Date('2024-01-01T08:00:00'),
          endTime: new Date('2024-01-01T08:30:00'),
          availableCapacity: 2,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
        {
          startTime: new Date('2024-01-01T08:30:00'),
          endTime: new Date('2024-01-01T09:00:00'),
          availableCapacity: 0,
          totalCapacity: 3,
          isAvailable: false,
          isFullyBooked: true,
          displayStatus: 'fully-booked',
        },
        {
          startTime: new Date('2024-01-01T09:15:00'),
          endTime: new Date('2024-01-01T09:45:00'),
          availableCapacity: 1,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
      ];

      const result = service.groupSlotsByHour(slots);

      expect(result).toHaveLength(2);

      // Check 8am group
      const eightAmGroup = result.find((g) => g.hourValue === 8);
      expect(eightAmGroup).toBeDefined();
      expect(eightAmGroup!.hour).toBe('08:00am');
      expect(eightAmGroup!.availableSlots).toHaveLength(1);
      expect(eightAmGroup!.unavailableSlots).toHaveLength(1);

      // Check 9am group
      const nineAmGroup = result.find((g) => g.hourValue === 9);
      expect(nineAmGroup).toBeDefined();
      expect(nineAmGroup!.hour).toBe('09:00am');
      expect(nineAmGroup!.availableSlots).toHaveLength(1);
      expect(nineAmGroup!.unavailableSlots).toHaveLength(0);
    });

    it('should sort groups by hour value', () => {
      const slots: TimeSlot[] = [
        {
          startTime: new Date('2024-01-01T14:00:00'),
          endTime: new Date('2024-01-01T14:30:00'),
          availableCapacity: 2,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
        {
          startTime: new Date('2024-01-01T08:00:00'),
          endTime: new Date('2024-01-01T08:30:00'),
          availableCapacity: 1,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
        {
          startTime: new Date('2024-01-01T11:00:00'),
          endTime: new Date('2024-01-01T11:30:00'),
          availableCapacity: 3,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
      ];

      const result = service.groupSlotsByHour(slots);

      expect(result).toHaveLength(3);
      expect(result[0].hourValue).toBe(8);
      expect(result[0].hour).toBe('08:00am');
      expect(result[1].hourValue).toBe(11);
      expect(result[1].hour).toBe('11:00am');
      expect(result[2].hourValue).toBe(14);
      expect(result[2].hour).toBe('02:00pm');
    });

    it('should handle multiple slots in the same hour', () => {
      const slots: TimeSlot[] = [
        {
          startTime: new Date('2024-01-01T08:00:00'),
          endTime: new Date('2024-01-01T08:30:00'),
          availableCapacity: 2,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
        {
          startTime: new Date('2024-01-01T08:15:00'),
          endTime: new Date('2024-01-01T08:45:00'),
          availableCapacity: 0,
          totalCapacity: 3,
          isAvailable: false,
          isFullyBooked: true,
          displayStatus: 'fully-booked',
        },
        {
          startTime: new Date('2024-01-01T08:30:00'),
          endTime: new Date('2024-01-01T09:00:00'),
          availableCapacity: 1,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
      ];

      const result = service.groupSlotsByHour(slots);

      expect(result).toHaveLength(1);
      expect(result[0].hourValue).toBe(8);
      expect(result[0].hour).toBe('08:00am');
      expect(result[0].availableSlots).toHaveLength(2);
      expect(result[0].unavailableSlots).toHaveLength(1);
    });

    it('should handle empty slots array', () => {
      const result = service.groupSlotsByHour([]);

      expect(result).toHaveLength(0);
    });

    it('should handle slots spanning across different hours', () => {
      const slots: TimeSlot[] = [
        {
          startTime: new Date('2024-01-01T08:45:00'),
          endTime: new Date('2024-01-01T09:15:00'),
          availableCapacity: 2,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
        {
          startTime: new Date('2024-01-01T09:30:00'),
          endTime: new Date('2024-01-01T10:00:00'),
          availableCapacity: 1,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available',
        },
      ];

      const result = service.groupSlotsByHour(slots);

      expect(result).toHaveLength(2);

      // Slot starting at 8:45 should be in 8am group
      const eightAmGroup = result.find((g) => g.hourValue === 8);
      expect(eightAmGroup).toBeDefined();
      expect(eightAmGroup!.availableSlots).toHaveLength(1);
      expect(eightAmGroup!.availableSlots[0].startTime.getMinutes()).toBe(45);

      // Slot starting at 9:30 should be in 9am group
      const nineAmGroup = result.find((g) => g.hourValue === 9);
      expect(nineAmGroup).toBeDefined();
      expect(nineAmGroup!.availableSlots).toHaveLength(1);
      expect(nineAmGroup!.availableSlots[0].startTime.getMinutes()).toBe(30);
    });
  });
});
