import { renderHook, act } from '@testing-library/react';
import { useActiveServices, useAvailableSlots, useCreateStaffBooking } from '../use-schedule';
import { getAvailableSlots } from '@/lib/api';

// Mock the API functions
jest.mock('@/lib/api', () => ({
  getActiveServices: jest.fn(),
  getAvailableSlots: jest.fn(),
  createStaffBooking: jest.fn(),
}));

const mockGetAvailableSlots = getAvailableSlots as jest.MockedFunction<typeof getAvailableSlots>;

// Mock the retry hook
jest.mock('@/hooks/use-retry', () => ({
  useRetry: jest.fn((fn) => ({
    executeWithRetry: fn,
    isRetrying: false,
    attempts: 0,
    reset: jest.fn(),
  })),
}));

describe('Schedule Hooks', () => {
  describe('useActiveServices', () => {
    it('should initialize with correct default state', () => {
      const { result } = renderHook(() => useActiveServices());

      expect(result.current.services).toEqual([]);
      expect(result.current.loading).toBe(false);
      expect(result.current.loaded).toBe(false);
      expect(result.current.error).toBe(null);
    });

    it('should provide loadActiveServices function', () => {
      const { result } = renderHook(() => useActiveServices());

      expect(typeof result.current.loadActiveServices).toBe('function');
      expect(typeof result.current.clearError).toBe('function');
      expect(typeof result.current.refresh).toBe('function');
    });
  });

  describe('useAvailableSlots', () => {
    it('should initialize with correct default state', () => {
      const { result } = renderHook(() => useAvailableSlots());

      expect(result.current.slots).toEqual([]);
      expect(result.current.unavailableSlots).toEqual([]);
      expect(result.current.hourlyGroups).toEqual([]);
      expect(result.current.loading).toBe(false);
      expect(result.current.loaded).toBe(false);
      expect(result.current.error).toBe(null);
      expect(result.current.lastQuery).toBe(null);
    });

    it('should provide slot management functions', () => {
      const { result } = renderHook(() => useAvailableSlots());

      expect(typeof result.current.loadAvailableSlots).toBe('function');
      expect(typeof result.current.clearSlots).toBe('function');
      expect(typeof result.current.updateSlotCapacity).toBe('function');
      expect(typeof result.current.isSlotSelectable).toBe('function');
      expect(typeof result.current.getSelectableSlots).toBe('function');
    });

    it('should validate slot selectability correctly', () => {
      const { result } = renderHook(() => useAvailableSlots());

      const availableSlot = {
        startTime: new Date(),
        endTime: new Date(),
        availableCapacity: 2,
        totalCapacity: 3,
        isAvailable: true,
        isFullyBooked: false,
        displayStatus: 'available' as const
      };

      const fullyBookedSlot = {
        startTime: new Date(),
        endTime: new Date(),
        availableCapacity: 0,
        totalCapacity: 3,
        isAvailable: false,
        isFullyBooked: true,
        displayStatus: 'fully-booked' as const
      };

      const pastSlot = {
        startTime: new Date(),
        endTime: new Date(),
        availableCapacity: 1,
        totalCapacity: 3,
        isAvailable: false,
        isFullyBooked: false,
        displayStatus: 'past' as const
      };

      expect(result.current.isSlotSelectable(availableSlot)).toBe(true);
      expect(result.current.isSlotSelectable(fullyBookedSlot)).toBe(false);
      expect(result.current.isSlotSelectable(pastSlot)).toBe(false);
    });

    it('should handle malformed slot response data', async () => {
      const { result } = renderHook(() => useAvailableSlots());

      // Test invalid response object
      mockGetAvailableSlots.mockRejectedValueOnce(new Error('Invalid slot response: Response is not an object'));

      await act(async () => {
        await result.current.loadAvailableSlots('business-1', 'service-1', { startDate: '2024-01-01' });
      });

      expect(result.current.error).toContain('Data format error');
      expect(result.current.loading).toBe(false);
    });

    it('should handle network errors appropriately', async () => {
      const { result } = renderHook(() => useAvailableSlots());

      // Test network error
      mockGetAvailableSlots.mockRejectedValueOnce(new Error('fetch failed'));

      await act(async () => {
        await result.current.loadAvailableSlots('business-1', 'service-1', { startDate: '2024-01-01' });
      });

      expect(result.current.error).toContain('Network error');
      expect(result.current.loading).toBe(false);
    });

    it('should handle server errors appropriately', async () => {
      const { result } = renderHook(() => useAvailableSlots());

      // Test 500 error
      mockGetAvailableSlots.mockRejectedValueOnce(new Error('500 Internal Server Error'));

      await act(async () => {
        await result.current.loadAvailableSlots('business-1', 'service-1', { startDate: '2024-01-01' });
      });

      expect(result.current.error).toContain('Server error');
      expect(result.current.loading).toBe(false);
    });

    it('should validate SlotResponse structure', async () => {
      const { result } = renderHook(() => useAvailableSlots());

      // Test missing required arrays
      mockGetAvailableSlots.mockResolvedValueOnce({
        availableSlots: null, // Invalid - should be array
        unavailableSlots: [],
        hourlyGroups: []
      } as any);

      await act(async () => {
        await result.current.loadAvailableSlots('business-1', 'service-1', { startDate: '2024-01-01' });
      });

      expect(result.current.error).toContain('availableSlots must be an array');
    });

    it('should transform valid SlotResponse correctly', async () => {
      const { result } = renderHook(() => useAvailableSlots());

      const mockResponse = {
        availableSlots: [{
          startTime: '2024-01-01T10:00:00Z',
          endTime: '2024-01-01T11:00:00Z',
          availableCapacity: 2,
          totalCapacity: 3,
          isAvailable: true,
          isFullyBooked: false,
          displayStatus: 'available'
        }],
        unavailableSlots: [{
          startTime: '2024-01-01T12:00:00Z',
          endTime: '2024-01-01T13:00:00Z',
          availableCapacity: 0,
          totalCapacity: 3,
          isAvailable: false,
          isFullyBooked: true,
          displayStatus: 'fully-booked'
        }],
        hourlyGroups: [{
          hour: '10:00am',
          hourValue: 10,
          availableSlots: [{
            startTime: '2024-01-01T10:00:00Z',
            endTime: '2024-01-01T11:00:00Z',
            availableCapacity: 2,
            totalCapacity: 3,
            isAvailable: true,
            isFullyBooked: false,
            displayStatus: 'available'
          }],
          unavailableSlots: []
        }]
      };

      mockGetAvailableSlots.mockResolvedValueOnce(mockResponse);

      await act(async () => {
        await result.current.loadAvailableSlots('business-1', 'service-1', { startDate: '2024-01-01' });
      });

      expect(result.current.error).toBe(null);
      expect(result.current.slots).toHaveLength(1);
      expect(result.current.unavailableSlots).toHaveLength(1);
      expect(result.current.hourlyGroups).toHaveLength(1);
      expect(result.current.slots[0].startTime).toBeInstanceOf(Date);
      expect(result.current.loaded).toBe(true);
    });

    it('should filter selectable slots correctly', async () => {
      const { result } = renderHook(() => useAvailableSlots());

      const mockResponse = {
        availableSlots: [
          {
            startTime: '2024-01-01T10:00:00Z',
            endTime: '2024-01-01T11:00:00Z',
            availableCapacity: 2,
            totalCapacity: 3,
            isAvailable: true,
            isFullyBooked: false,
            displayStatus: 'available'
          },
          {
            startTime: '2024-01-01T11:00:00Z',
            endTime: '2024-01-01T12:00:00Z',
            availableCapacity: 0,
            totalCapacity: 3,
            isAvailable: false,
            isFullyBooked: true,
            displayStatus: 'fully-booked'
          }
        ],
        unavailableSlots: [],
        hourlyGroups: []
      };

      mockGetAvailableSlots.mockResolvedValueOnce(mockResponse);

      await act(async () => {
        await result.current.loadAvailableSlots('business-1', 'service-1', { startDate: '2024-01-01' });
      });

      const selectableSlots = result.current.getSelectableSlots();
      expect(selectableSlots).toHaveLength(1);
      expect(selectableSlots[0].availableCapacity).toBe(2);
    });
  });

  describe('useCreateStaffBooking', () => {
    it('should initialize with correct default state', () => {
      const { result } = renderHook(() => useCreateStaffBooking());

      expect(result.current.loading).toBe(false);
      expect(result.current.error).toBe(null);
      expect(result.current.lastCreatedBooking).toBe(null);
    });

    it('should provide booking creation functions', () => {
      const { result } = renderHook(() => useCreateStaffBooking());

      expect(typeof result.current.createBooking).toBe('function');
      expect(typeof result.current.validateBookingData).toBe('function');
      expect(typeof result.current.clearError).toBe('function');
    });

    it('should validate booking data correctly', () => {
      const { result } = renderHook(() => useCreateStaffBooking());

      const invalidData = {
        serviceId: '',
        customerName: '',
        customerEmail: 'invalid-email',
        customerPhone: '',
        startTime: '',
        endTime: '',
      };

      const errors = result.current.validateBookingData(invalidData);
      
      expect(errors).toContain('Service is required');
      expect(errors).toContain('Customer name is required');
      expect(errors).toContain('Customer email is invalid');
      expect(errors).toContain('Customer phone is required');
      expect(errors).toContain('Start time is required');
      expect(errors).toContain('End time is required');
    });

    it('should validate valid booking data', () => {
      const { result } = renderHook(() => useCreateStaffBooking());

      const validData = {
        serviceId: 'service-1',
        customerName: 'John Doe',
        customerEmail: 'john@example.com',
        customerPhone: '+1234567890',
        startTime: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
        endTime: new Date(Date.now() + 86400000 + 3600000).toISOString(), // Tomorrow + 1 hour
      };

      const errors = result.current.validateBookingData(validData);
      
      expect(errors).toEqual([]);
    });
  });
});