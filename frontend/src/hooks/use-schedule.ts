// Re-export all schedule-related hooks for convenience
export { useActiveServices } from './use-active-services';
export { useAvailableSlots } from './use-available-slots';
export { useCreateStaffBooking } from './use-create-staff-booking';

// Export types for convenience
export type { TimeSlot, SlotQuery, StaffCreateBookingData } from '@/lib/api';