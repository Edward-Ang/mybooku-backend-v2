import { render, screen, fireEvent } from '@testing-library/react';
import { SlotCard } from '@/components/booking/slot-card';
import { TimeSlot } from '@/lib/api';

const mockAvailableSlot: TimeSlot = {
  startTime: new Date('2024-01-15T10:00:00Z'),
  endTime: new Date('2024-01-15T10:30:00Z'),
  availableCapacity: 2,
  totalCapacity: 3,
  isAvailable: true,
  isFullyBooked: false,
  displayStatus: 'available'
};

const mockFullyBookedSlot: TimeSlot = {
  startTime: new Date('2024-01-15T10:30:00Z'),
  endTime: new Date('2024-01-15T11:00:00Z'),
  availableCapacity: 0,
  totalCapacity: 3,
  isAvailable: false,
  isFullyBooked: true,
  displayStatus: 'fully-booked'
};

describe('SlotCard', () => {
  it('renders available slot correctly', () => {
    const mockOnSelect = jest.fn();
    render(<SlotCard slot={mockAvailableSlot} onSelect={mockOnSelect} />);
    
    expect(screen.getByText('Available')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 available')).toBeInTheDocument();
    // Check for time display (format may vary by locale)
    expect(screen.getByText(/6:00 PM/)).toBeInTheDocument();
    expect(screen.getByText(/6:30 PM/)).toBeInTheDocument();
  });

  it('renders fully booked slot correctly', () => {
    const mockOnSelect = jest.fn();
    render(<SlotCard slot={mockFullyBookedSlot} onSelect={mockOnSelect} />);
    
    expect(screen.getByText('Full')).toBeInTheDocument();
    expect(screen.getByText('0 of 3 available')).toBeInTheDocument();
    // Check for time display (format may vary by locale)
    expect(screen.getByText(/6:30 PM/)).toBeInTheDocument();
    expect(screen.getByText(/7:00 PM/)).toBeInTheDocument();
  });

  it('calls onSelect when available slot is clicked', () => {
    const mockOnSelect = jest.fn();
    render(<SlotCard slot={mockAvailableSlot} onSelect={mockOnSelect} />);
    
    fireEvent.click(screen.getByRole('button'));
    expect(mockOnSelect).toHaveBeenCalledWith(mockAvailableSlot);
  });

  it('does not call onSelect when fully booked slot is clicked', () => {
    const mockOnSelect = jest.fn();
    render(<SlotCard slot={mockFullyBookedSlot} onSelect={mockOnSelect} />);
    
    // Fully booked slots should not be clickable - find by aria-label
    const card = screen.getByLabelText(/Slot from .* is fully booked/);
    fireEvent.click(card);
    expect(mockOnSelect).not.toHaveBeenCalled();
  });

  it('applies correct styling for available vs unavailable slots', () => {
    const { container: availableContainer } = render(<SlotCard slot={mockAvailableSlot} onSelect={jest.fn()} />);
    const { container: bookedContainer } = render(<SlotCard slot={mockFullyBookedSlot} onSelect={jest.fn()} />);
    
    // Available slot should have hover classes
    const availableCard = availableContainer.querySelector('[role="button"]');
    expect(availableCard).toHaveClass('cursor-pointer', 'hover:bg-accent/50');
    
    // Fully booked slot should have disabled styling
    const bookedCard = bookedContainer.querySelector('[aria-disabled="true"]');
    expect(bookedCard).toHaveClass('cursor-not-allowed', 'bg-muted/30', 'opacity-60');
  });

  it('displays capacity information clearly', () => {
    const { container } = render(<SlotCard slot={mockAvailableSlot} onSelect={jest.fn()} />);
    
    // Should show capacity text
    expect(screen.getByText('2 of 3 available')).toBeInTheDocument();
    
    // Should have clock and users icons
    const clockIcon = container.querySelector('.lucide-clock');
    const usersIcon = container.querySelector('.lucide-users');
    expect(clockIcon).toBeInTheDocument();
    expect(usersIcon).toBeInTheDocument();
  });
});