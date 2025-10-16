import { TimeSlot, HourlySlotGroup } from '../interfaces/time-slot.interface';
import { TimeZoneInfo, DateTimeWithTimeZone } from '../interfaces';

export class TimeSlotWithTimeZoneDto implements TimeSlot {
  startTime: Date;
  endTime: Date;
  availableCapacity: number;
  totalCapacity: number;
  isAvailable: boolean;
  isFullyBooked: boolean;
  displayStatus: 'available' | 'fully-booked' | 'past';
  businessTimeZone?: string;
  userTimeZone?: string;
  displayTimes?: {
    startTime: string;
    endTime: string;
    timeZoneAbbr: string;
  };
}

export class TimeSlotDto implements TimeSlot {
  startTime: Date;
  endTime: Date;
  availableCapacity: number;
  totalCapacity: number;
  isAvailable: boolean;
  isFullyBooked: boolean;
  displayStatus: 'available' | 'fully-booked' | 'past';
}

export class HourlySlotGroupWithTimeZoneDto implements HourlySlotGroup {
  hour: string;
  hourValue: number;
  availableSlots: TimeSlotWithTimeZoneDto[];
  unavailableSlots: TimeSlotWithTimeZoneDto[];
}

export class HourlySlotGroupDto implements HourlySlotGroup {
  hour: string;
  hourValue: number;
  availableSlots: TimeSlot[];
  unavailableSlots: TimeSlot[];
}

export class SlotResponseWithTimeZoneDto {
  availableSlots: TimeSlotWithTimeZoneDto[];
  unavailableSlots: TimeSlotWithTimeZoneDto[];
  hourlyGroups: HourlySlotGroupWithTimeZoneDto[];
  businessTimeZone: string;
  userTimeZone?: string;
  timeZoneInfo?: {
    business: TimeZoneInfo;
    user?: TimeZoneInfo;
  };
}

export class SlotResponseDto {
  availableSlots: TimeSlot[];
  unavailableSlots: TimeSlot[];
  hourlyGroups: HourlySlotGroup[];
}
