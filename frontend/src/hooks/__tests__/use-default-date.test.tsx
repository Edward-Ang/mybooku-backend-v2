import { renderHook } from '@testing-library/react';
import { useDefaultDate } from '../use-default-date';

// Mock the API function
jest.mock('@/lib/api');

import { getBusinessWithAvailability } from '@/lib/api';
const mockGetBusinessWithAvailability = getBusinessWithAvailability as jest.MockedFunction<typeof getBusinessWithAvailability>;

// Helper function to create mock business response
const createMockBusinessResponse = (businessHours: any[]) => ({
  id: 'business-123',
  name: 'Test Business',
  availability: businessHours.map(h => ({
    dayOfWeek: h.dayOfWeek,
    isClosed: h.isClosed,
    openTime: h.openTime,
    closeTime: h.closeTime
  }))
} as any);

describe('useDefaultDate', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Reset date to a known value for consistent testing
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-01-15T14:30:00')); // Monday 2:30 PM local time
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  const mockBusinessHours = [
    { dayOfWeek: 1, openTime: '09:00', closeTime: '17:00', isClosed: false }, // Monday
    { dayOfWeek: 2, openTime: '09:00', closeTime: '17:00', isClosed: false }, // Tuesday
    { dayOfWeek: 3, openTime: '09:00', closeTime: '17:00', isClosed: false }, // Wednesday
    { dayOfWeek: 4, openTime: '09:00', closeTime: '17:00', isClosed: false }, // Thursday
    { dayOfWeek: 5, openTime: '09:00', closeTime: '17:00', isClosed: false }, // Friday
    { dayOfWeek: 6, openTime: '09:00', closeTime: '17:00', isClosed: true },  // Saturday - closed
    { dayOfWeek: 0, openTime: '09:00', closeTime: '17:00', isClosed: true },  // Sunday - closed
  ];

  describe('getDefaultDate', () => {
    it('should return today when no business ID is provided (requirement 7.1)', async () => {
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate();
      const today = new Date();
      
      expect(defaultDate.toDateString()).toBe(today.toDateString());
    });

    it('should return today when within business hours (requirement 7.1)', async () => {
      // Set time to 2:30 PM on Monday (within business hours)
      jest.setSystemTime(new Date('2024-01-15T14:30:00')); // Monday 2:30 PM local time
      
      mockGetBusinessWithAvailability.mockResolvedValueOnce(createMockBusinessResponse(mockBusinessHours));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate('business-123');
      const today = new Date();
      
      expect(defaultDate.toDateString()).toBe(today.toDateString());
      expect(mockGetBusinessWithAvailability).toHaveBeenCalledWith('business-123');
    });

    it('should return next business day when outside business hours (requirement 7.4)', async () => {
      // Set time to 6 PM (after business hours)
      jest.setSystemTime(new Date('2024-01-15T18:00:00')); // Monday 6:00 PM local time
      
      mockGetBusinessWithAvailability.mockResolvedValueOnce(createMockBusinessResponse(mockBusinessHours));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate('business-123');
      const tomorrow = new Date('2024-01-16'); // Tuesday
      
      expect(defaultDate.toDateString()).toBe(tomorrow.toDateString());
    });

    it('should return next business day when today is closed (requirement 7.4)', async () => {
      // Set time to Saturday (closed day)
      jest.setSystemTime(new Date('2024-01-13T14:00:00')); // Saturday 2:00 PM local time
      
      mockGetBusinessWithAvailability.mockResolvedValueOnce(createMockBusinessResponse(mockBusinessHours));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate('business-123');
      const nextMonday = new Date('2024-01-15'); // Monday
      
      expect(defaultDate.toDateString()).toBe(nextMonday.toDateString());
    });

    it('should handle multiple calls consistently', async () => {
      mockGetBusinessWithAvailability.mockResolvedValue(createMockBusinessResponse(mockBusinessHours));
      
      const { result } = renderHook(() => useDefaultDate());
      
      // Multiple calls should return consistent results
      const firstResult = await result.current.getDefaultDate('business-123');
      const secondResult = await result.current.getDefaultDate('business-123');
      
      // Both should return the same date
      expect(firstResult.toDateString()).toBe(secondResult.toDateString());
    });

    it('should return today as fallback when API fails', async () => {
      // Set time to 2:30 PM on Monday (within business hours)
      jest.setSystemTime(new Date('2024-01-15T14:30:00')); // Monday 2:30 PM local time
      
      mockGetBusinessWithAvailability.mockRejectedValueOnce(new Error('API Error'));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate('business-123');
      const today = new Date();
      
      expect(defaultDate.toDateString()).toBe(today.toDateString());
    });

    it('should handle early morning hours correctly (requirement 7.4)', async () => {
      // Set time to 7 AM (before business hours)
      jest.setSystemTime(new Date('2024-01-15T07:00:00')); // Monday 7:00 AM local time
      
      mockGetBusinessWithAvailability.mockResolvedValueOnce(createMockBusinessResponse(mockBusinessHours));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate('business-123');
      const tomorrow = new Date('2024-01-16'); // Tuesday - should suggest next business day since before hours
      
      // Should suggest next business day since it's before business hours
      expect(defaultDate.toDateString()).toBe(tomorrow.toDateString());
    });

    it('should handle Sunday correctly by suggesting Monday (requirement 7.4)', async () => {
      // Set time to Sunday
      jest.setSystemTime(new Date('2024-01-14T14:00:00')); // Sunday 2:00 PM local time
      
      mockGetBusinessWithAvailability.mockResolvedValueOnce(createMockBusinessResponse(mockBusinessHours));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate('business-123');
      const nextMonday = new Date('2024-01-15'); // Monday
      
      expect(defaultDate.toDateString()).toBe(nextMonday.toDateString());
    });

    it('should handle edge case of Friday evening suggesting Monday (requirement 7.4)', async () => {
      // Set time to Friday 6 PM (after business hours)
      jest.setSystemTime(new Date('2024-01-19T18:00:00')); // Friday 6:00 PM local time
      
      mockGetBusinessWithAvailability.mockResolvedValueOnce(createMockBusinessResponse(mockBusinessHours));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const defaultDate = await result.current.getDefaultDate('business-123');
      const nextMonday = new Date('2024-01-22'); // Monday (skipping weekend)
      
      expect(defaultDate.toDateString()).toBe(nextMonday.toDateString());
    });
  });

  describe('isWithinBusinessHours', () => {
    it('should return true when within business hours', () => {
      const { result } = renderHook(() => useDefaultDate());
      
      const mondayAfternoon = new Date('2024-01-15T14:30:00'); // Monday 2:30 PM local time
      const isWithin = result.current.isWithinBusinessHours(mondayAfternoon, mockBusinessHours);
      
      expect(isWithin).toBe(true);
    });

    it('should return false when before business hours', () => {
      const { result } = renderHook(() => useDefaultDate());
      
      const mondayMorning = new Date('2024-01-15T08:00:00'); // Monday 8:00 AM local time
      const isWithin = result.current.isWithinBusinessHours(mondayMorning, mockBusinessHours);
      
      expect(isWithin).toBe(false);
    });

    it('should return false when after business hours', () => {
      const { result } = renderHook(() => useDefaultDate());
      
      const mondayEvening = new Date('2024-01-15T18:00:00'); // Monday 6:00 PM local time
      const isWithin = result.current.isWithinBusinessHours(mondayEvening, mockBusinessHours);
      
      expect(isWithin).toBe(false);
    });

    it('should return false when business is closed', () => {
      const { result } = renderHook(() => useDefaultDate());
      
      const saturday = new Date('2024-01-13T14:00:00'); // Saturday 2:00 PM local time
      const isWithin = result.current.isWithinBusinessHours(saturday, mockBusinessHours);
      
      expect(isWithin).toBe(false);
    });
  });

  describe('getNextBusinessDay', () => {
    it('should return next open day when current day is closed', () => {
      // Set to Saturday
      jest.setSystemTime(new Date('2024-01-13T14:00:00Z')); // Saturday
      
      const { result } = renderHook(() => useDefaultDate());
      
      const nextBusinessDay = result.current.getNextBusinessDay(mockBusinessHours);
      const expectedMonday = new Date('2024-01-15'); // Monday
      
      expect(nextBusinessDay.toDateString()).toBe(expectedMonday.toDateString());
    });

    it('should return tomorrow when tomorrow is open', () => {
      // Set to Monday
      jest.setSystemTime(new Date('2024-01-15T14:00:00Z')); // Monday
      
      const { result } = renderHook(() => useDefaultDate());
      
      const nextBusinessDay = result.current.getNextBusinessDay(mockBusinessHours);
      const expectedTuesday = new Date('2024-01-16'); // Tuesday
      
      expect(nextBusinessDay.toDateString()).toBe(expectedTuesday.toDateString());
    });

    it('should return tomorrow as fallback when no business days found', () => {
      // All days closed
      const allClosedHours = mockBusinessHours.map(h => ({ ...h, isClosed: true }));
      
      const { result } = renderHook(() => useDefaultDate());
      
      const nextBusinessDay = result.current.getNextBusinessDay(allClosedHours);
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      expect(nextBusinessDay.toDateString()).toBe(tomorrow.toDateString());
    });
  });
});