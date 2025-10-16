export interface TimeSlot {
  startTime: Date;
  endTime: Date;
  availableCapacity: number;
  totalCapacity: number;
  isAvailable: boolean;
  isFullyBooked: boolean;
  displayStatus: 'available' | 'fully-booked' | 'past';
}

export interface TimeSlotWithTimeZone extends TimeSlot {
  businessTimeZone: string;
  userTimeZone?: string;
  displayTimes: {
    startTime: string;
    endTime: string;
    timeZoneAbbr: string;
  };
}

export interface HourlySlotGroup {
  hour: string; // e.g., "08:00am"
  hourValue: number; // e.g., 8 for sorting
  availableSlots: TimeSlot[];
  unavailableSlots: TimeSlot[];
}

export interface HourlySlotGroupWithTimeZone {
  hour: string; // e.g., "08:00am"
  hourValue: number; // e.g., 8 for sorting
  availableSlots: TimeSlotWithTimeZone[];
  unavailableSlots: TimeSlotWithTimeZone[];
}

export interface SlotResponse {
  availableSlots: TimeSlot[];
  unavailableSlots: TimeSlot[];
  hourlyGroups: HourlySlotGroup[];
}

export interface SlotResponseWithTimeZone {
  availableSlots: TimeSlotWithTimeZone[];
  unavailableSlots: TimeSlotWithTimeZone[];
  hourlyGroups: HourlySlotGroupWithTimeZone[];
  businessTimeZone: string;
  userTimeZone?: string;
}
