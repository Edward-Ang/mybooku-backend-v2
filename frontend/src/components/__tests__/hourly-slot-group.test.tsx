import { render, screen } from '@testing-library/react';
import { HourlySlotGroup } from '@/components/booking/hourly-slot-group';
import { HourlySlotGroup as HourlySlotGroupType, TimeSlot } from '@/lib/api';

const mockSlot: TimeSlot = {
  startTime: new Date('2024-01-15T10:00:00Z'),
  endTime: new Date('2024-01-15T10:30:00Z'),
  availableCapacity: 2,
  totalCapacity: 3,
  isAvailable: true,
  isFullyBooked: false,
  displayStatus: 'available'
};

const mockUnavailableSlot: TimeSlot = {
  startTime: new Date('2024-01-15T10:30:00Z'),
  endTime: new Date('2024-01-15T11:00:00Z'),
  availableCapacity: 0,
  totalCapacity: 3,
  isAvailable: false,
  isFullyBooked: true,
  displayStatus: 'fully-booked'
};

const mockGroup: HourlySlotGroupType = {
  hour: '10:00am',
  hourValue: 10,
  availableSlots: [mockSlot],
  unavailableSlots: [mockUnavailableSlot]
};

describe('HourlySlotGroup', () => {
  it('renders hour header correctly', () => {
    render(<HourlySlotGroup group={mockGroup} onSlotSelect={jest.fn()} />);
    
    expect(screen.getByText('10:00am')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 available')).toBeInTheDocument();
  });

  it('renders both available and unavailable slots', () => {
    render(<HourlySlotGroup group={mockGroup} onSlotSelect={jest.fn()} />);
    
    // Should show both slots - check for time components (format may vary by locale)
    expect(screen.getByText(/6:00 PM/)).toBeInTheDocument();
    expect(screen.getAllByText(/6:30 PM/)).toHaveLength(2); // Appears in both slots
    expect(screen.getByText(/7:00 PM/)).toBeInTheDocument();
    
    // Check for status indicators
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('Full')).toBeInTheDocument();
  });

  it('applies responsive grid classes correctly', () => {
    const { container } = render(<HourlySlotGroup group={mockGroup} onSlotSelect={jest.fn()} />);
    
    // Check that the slots grid has responsive classes
    const slotsGrid = container.querySelector('.grid');
    expect(slotsGrid).toHaveClass('grid-cols-1'); // Mobile: 1 column
    expect(slotsGrid).toHaveClass('sm:grid-cols-2'); // Small screens: 2 columns
    expect(slotsGrid).toHaveClass('lg:grid-cols-3'); // Large screens: 3 columns
    expect(slotsGrid).toHaveClass('xl:grid-cols-4'); // Extra large screens: 4 columns
  });

  it('applies minimalistic visual styling', () => {
    const { container } = render(<HourlySlotGroup group={mockGroup} onSlotSelect={jest.fn()} />);
    
    // Check simple grouping container
    const groupContainer = container.querySelector('.border.border-border.rounded-lg');
    expect(groupContainer).toBeInTheDocument();
    
    // Check hour header styling
    const hourHeader = container.querySelector('.bg-muted\\/30.border-b');
    expect(hourHeader).toBeInTheDocument();
    
    // Check hour title has semibold styling
    const hourTitle = screen.getByText('10:00am');
    expect(hourTitle).toHaveClass('text-lg', 'font-semibold');
  });
});