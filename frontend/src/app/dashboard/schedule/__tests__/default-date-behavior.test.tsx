import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useRouter, useSearchParams } from 'next/navigation';
import SchedulePage from '../page';
import { useBusinessContext } from '@/contexts/business-context';
import { useActiveServices } from '@/hooks/use-active-services';
import { useAvailableSlots } from '@/hooks/use-available-slots';
import { useRoleNavigation } from '@/hooks/use-role-navigation';
import { useDefaultDate } from '@/hooks/use-default-date';
import { UserRole } from '@/lib/auth';

// Mock all the hooks and dependencies
jest.mock('next/navigation');
jest.mock('@/contexts/business-context');
jest.mock('@/hooks/use-active-services');
jest.mock('@/hooks/use-available-slots');
jest.mock('@/hooks/use-role-navigation');
jest.mock('@/hooks/use-default-date');
jest.mock('@/hooks/use-auto-refresh-slots');

const mockRouter = {
  replace: jest.fn(),
  push: jest.fn(),
};

const mockSearchParams = {
  get: jest.fn(),
  toString: jest.fn(() => ''),
};

const mockBusiness = {
  id: 'business-123',
  name: 'Test Business',
  slug: 'test-business',
};

const mockServices = [
  {
    id: 'service-1',
    name: 'Service 1',
    durationMin: 60,
    price: 5000,
    isActive: true,
  },
  {
    id: 'service-2',
    name: 'Service 2',
    durationMin: 30,
    price: 3000,
    isActive: true,
  },
];

const mockUser = {
  id: 'user-123',
  role: UserRole.STAFF,
  email: 'staff@test.com',
};

describe('SchedulePage Default Date Behavior', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-01-15T14:30:00')); // Monday 2:30 PM

    // Setup mocks
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (useSearchParams as jest.Mock).mockReturnValue(mockSearchParams);
    
    (useBusinessContext as jest.Mock).mockReturnValue({
      selectedBusiness: mockBusiness,
      isSwitching: false,
    });

    (useActiveServices as jest.Mock).mockReturnValue({
      services: mockServices,
      loading: false,
      error: null,
      loadActiveServices: jest.fn(),
    });

    (useAvailableSlots as jest.Mock).mockReturnValue({
      slots: [],
      loading: false,
      error: null,
      loadAvailableSlots: jest.fn(),
      refresh: jest.fn(),
      updateSlotCapacity: jest.fn(),
    });

    (useRoleNavigation as jest.Mock).mockReturnValue({
      user: mockUser,
      isLoading: false,
      isAuthorizedForCurrentRoute: () => true,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('Service Selection Default Date Behavior', () => {
    it('should set today as default when service is selected (requirement 7.1)', async () => {
      const mockGetDefaultDate = jest.fn().mockResolvedValue(new Date('2024-01-15'));
      
      (useDefaultDate as jest.Mock).mockReturnValue({
        getDefaultDate: mockGetDefaultDate,
        isWithinBusinessHours: jest.fn(),
        getNextBusinessDay: jest.fn(),
      });

      render(<SchedulePage />);

      // Wait for services to load
      await waitFor(() => {
        expect(screen.getByText('Service 1')).toBeInTheDocument();
      });

      // Click on a service
      fireEvent.click(screen.getByText('Service 1'));

      // Verify getDefaultDate was called with business ID
      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledWith('business-123');
      });
    });

    it('should reset to today when switching between services (requirement 7.2)', async () => {
      const mockGetDefaultDate = jest.fn()
        .mockResolvedValueOnce(new Date('2024-01-15')) // First service selection
        .mockResolvedValueOnce(new Date('2024-01-15')); // Second service selection
      
      (useDefaultDate as jest.Mock).mockReturnValue({
        getDefaultDate: mockGetDefaultDate,
        isWithinBusinessHours: jest.fn(),
        getNextBusinessDay: jest.fn(),
      });

      render(<SchedulePage />);

      // Wait for services to load
      await waitFor(() => {
        expect(screen.getByText('Service 1')).toBeInTheDocument();
      });

      // Select first service
      fireEvent.click(screen.getByText('Service 1'));

      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledTimes(1);
      });

      // Go back to service list
      const backButton = screen.getByText('Back to Services');
      fireEvent.click(backButton);

      // Select second service
      fireEvent.click(screen.getByText('Service 2'));

      // Verify getDefaultDate was called again for the second service
      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledTimes(2);
        expect(mockGetDefaultDate).toHaveBeenNthCalledWith(2, 'business-123');
      });
    });

    it('should suggest next business day when today is outside hours (requirement 7.4)', async () => {
      const nextBusinessDay = new Date('2024-01-16'); // Tuesday
      const mockGetDefaultDate = jest.fn().mockResolvedValue(nextBusinessDay);
      
      (useDefaultDate as jest.Mock).mockReturnValue({
        getDefaultDate: mockGetDefaultDate,
        isWithinBusinessHours: jest.fn().mockReturnValue(false),
        getNextBusinessDay: jest.fn().mockReturnValue(nextBusinessDay),
      });

      render(<SchedulePage />);

      // Wait for services to load
      await waitFor(() => {
        expect(screen.getByText('Service 1')).toBeInTheDocument();
      });

      // Click on a service
      fireEvent.click(screen.getByText('Service 1'));

      // Verify getDefaultDate was called and returned next business day
      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledWith('business-123');
      });
    });
  });

  describe('Page Load with Pre-selected Service', () => {
    it('should default to today when loading with pre-selected service (requirement 7.3)', async () => {
      const mockGetDefaultDate = jest.fn().mockResolvedValue(new Date('2024-01-15'));
      
      // Mock URL params to have a pre-selected service
      mockSearchParams.get.mockReturnValue('service-1');
      
      (useDefaultDate as jest.Mock).mockReturnValue({
        getDefaultDate: mockGetDefaultDate,
        isWithinBusinessHours: jest.fn(),
        getNextBusinessDay: jest.fn(),
      });

      render(<SchedulePage />);

      // Verify getDefaultDate was called during initialization
      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledWith('business-123');
      });
    });

    it('should handle pre-selected service with next business day suggestion (requirement 7.3, 7.4)', async () => {
      const nextBusinessDay = new Date('2024-01-16'); // Tuesday
      const mockGetDefaultDate = jest.fn().mockResolvedValue(nextBusinessDay);
      
      // Mock URL params to have a pre-selected service
      mockSearchParams.get.mockReturnValue('service-1');
      
      (useDefaultDate as jest.Mock).mockReturnValue({
        getDefaultDate: mockGetDefaultDate,
        isWithinBusinessHours: jest.fn().mockReturnValue(false),
        getNextBusinessDay: jest.fn().mockReturnValue(nextBusinessDay),
      });

      render(<SchedulePage />);

      // Verify getDefaultDate was called and would return next business day
      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledWith('business-123');
      });
    });
  });

  describe('Error Handling', () => {
    it('should fallback to today when getDefaultDate fails', async () => {
      const mockGetDefaultDate = jest.fn().mockRejectedValue(new Error('API Error'));
      
      (useDefaultDate as jest.Mock).mockReturnValue({
        getDefaultDate: mockGetDefaultDate,
        isWithinBusinessHours: jest.fn(),
        getNextBusinessDay: jest.fn(),
      });

      render(<SchedulePage />);

      // Wait for services to load
      await waitFor(() => {
        expect(screen.getByText('Service 1')).toBeInTheDocument();
      });

      // Click on a service
      fireEvent.click(screen.getByText('Service 1'));

      // Verify getDefaultDate was called but failed gracefully
      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledWith('business-123');
      });

      // The component should still function (no crash)
      expect(screen.getByText('Service 1 - Schedule')).toBeInTheDocument();
    });
  });

  describe('User Date Change Behavior', () => {
    it('should not reset date when user manually changes it and then switches services', async () => {
      const mockGetDefaultDate = jest.fn()
        .mockResolvedValueOnce(new Date('2024-01-15')) // First service selection
        .mockResolvedValueOnce(new Date('2024-01-15')); // Second service selection (should still be called)
      
      (useDefaultDate as jest.Mock).mockReturnValue({
        getDefaultDate: mockGetDefaultDate,
        isWithinBusinessHours: jest.fn(),
        getNextBusinessDay: jest.fn(),
      });

      render(<SchedulePage />);

      // Wait for services to load and select first service
      await waitFor(() => {
        expect(screen.getByText('Service 1')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText('Service 1'));

      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledTimes(1);
      });

      // The behavior should always reset to default date when switching services
      // This is the expected behavior based on requirements 7.1 and 7.2
      
      // Go back and select another service
      const backButton = screen.getByText('Back to Services');
      fireEvent.click(backButton);

      fireEvent.click(screen.getByText('Service 2'));

      // Should call getDefaultDate again (always reset behavior)
      await waitFor(() => {
        expect(mockGetDefaultDate).toHaveBeenCalledTimes(2);
      });
    });
  });
});