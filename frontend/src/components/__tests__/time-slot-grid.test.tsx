import React from 'react';
import { render, screen } from '@testing-library/react';
import { TimeSlotGrid } from '@/components/booking/time-slot-grid';
import { Service, TimeSlot, HourlySlotGroup } from '@/lib/api';

// Mock the booking creation modal
jest.mock('@/components/booking-creation-modal', () => ({
  BookingCreationModal: ({ isOpen }: { isOpen: boolean }) => 
    isOpen ? <div data-testid="booking-modal">Booking Modal</div> : null
}));

const mockService: Service = {
  id: 'service-1',
  name: 'Test Service',
  durationMin: 60,
  price: 50,
  description: 'Test service description',
  isActive: true,
  businessId: 'business-1',
  paymentOption: 'PREPAID' as any,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString()
};

const mockTimeSlots: TimeSlot[] = [
  {
    startTime: new Date('2024-01-15T10:00:00Z'),
    endTime: new Date('2024-01-15T11:00:00Z'),
    availableCapacity: 2,
    totalCapacity: 2,
    isAvailable: true,
    isFullyBooked: false,
    displayStatus: 'available'
  },
  {
    startTime: new Date('2024-01-15T11:00:00Z'),
    endTime: new Date('2024-01-15T12:00:00Z'),
    availableCapacity: 1,
    totalCapacity: 2,
    isAvailable: true,
    isFullyBooked: false,
    displayStatus: 'available'
  }
];

const mockHourlyGroups: HourlySlotGroup[] = [
  {
    hour: '10:00am',
    hourValue: 10,
    availableSlots: [mockTimeSlots[0]],
    unavailableSlots: []
  },
  {
    hour: '11:00am',
    hourValue: 11,
    availableSlots: [mockTimeSlots[1]],
    unavailableSlots: []
  }
];

describe('TimeSlotGrid', () => {
  const defaultProps = {
    service: mockService,
    selectedDate: new Date('2024-01-15'),
    availableSlots: mockTimeSlots,
    unavailableSlots: [],
    hourlyGroups: mockHourlyGroups,
    onDateChange: jest.fn(),
    onBookingCreated: jest.fn(),
    isLoading: false,
    error: null
  };

  it('renders without crashing', () => {
    render(<TimeSlotGrid {...defaultProps} />);
    expect(screen.getByText('Select Date:')).toBeDefined();
  });

  it('shows loading state', () => {
    render(<TimeSlotGrid {...defaultProps} isLoading={true} />);
    // Should show skeleton loading state
    expect(screen.getByText('Select Date:')).toBeDefined();
  });

  it('shows error state', () => {
    render(<TimeSlotGrid {...defaultProps} error="Test error" />);
    expect(screen.getByText('Failed to Load Slots')).toBeDefined();
    expect(screen.getByText('Test error')).toBeDefined();
  });

  it('shows empty state when no slots available', () => {
    render(<TimeSlotGrid {...defaultProps} availableSlots={[]} unavailableSlots={[]} hourlyGroups={[]} />);
    expect(screen.getByText('No Available Slots')).toBeDefined();
  });

  it('displays available time slots', () => {
    render(<TimeSlotGrid {...defaultProps} />);
    
    // Look for hour headers
    expect(screen.getByText('10:00am')).toBeDefined();
    expect(screen.getByText('11:00am')).toBeDefined();
    
    // Look for capacity information in slot cards (new format)
    expect(screen.getByText('2 of 2 available')).toBeDefined();
    expect(screen.getByText('1 of 2 available')).toBeDefined();
  });
});