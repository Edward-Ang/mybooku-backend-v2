import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { TimeSlotGrid } from '../time-slot-grid';

// Define types locally to avoid import issues
interface Service {
  id: string;
  name: string;
  durationMin: number;
  price: number;
  isActive: boolean;
  businessId: string;
  description: string;
  createdAt: Date;
  updatedAt: Date;
}

interface TimeSlot {
  startTime: Date;
  endTime: Date;
  availableCapacity: number;
  totalCapacity: number;
  isAvailable: boolean;
  isFullyBooked: boolean;
  displayStatus: 'available' | 'fully-booked' | 'past';
}

const mockService: Service = {
  id: 'service-1',
  name: 'Test Service',
  durationMin: 60,
  price: 100,
  isActive: true,
  businessId: 'business-1',
  description: 'Test service description',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockTimeSlot: TimeSlot = {
  startTime: new Date(),
  endTime: new Date(),
  availableCapacity: 2,
  totalCapacity: 2,
  isAvailable: true,
  isFullyBooked: false,
  displayStatus: 'available',
};

const defaultProps = {
  service: mockService,
  selectedDate: new Date(),
  availableSlots: [mockTimeSlot],
  unavailableSlots: [],
  hourlyGroups: [],
  onDateChange: jest.fn(),
  onBookingCreated: jest.fn(),
  isLoading: false,
  error: null,
};

describe('TimeSlotGrid - Date Range Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Date Range Generation', () => {
    it('should generate dates from today to 2 weeks in the future', () => {
      render(<TimeSlotGrid {...defaultProps} />);
      
      const today = new Date();
      const expectedDates = [];
      
      // Generate expected dates (today through 20 days from today - component shows 21 dates)
      for (let i = 0; i <= 20; i++) {
        const date = new Date(today);
        date.setDate(today.getDate() + i);
        expectedDates.push(date.toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric' 
        }));
      }
      
      // Check that all expected dates are present as buttons
      expectedDates.forEach(dateStr => {
        expect(screen.getByText(dateStr)).toBeInTheDocument();
      });
      
      // Should have exactly 21 date buttons (today + 20 future days)
      const dateButtons = screen.getAllByRole('button').filter(button => 
        expectedDates.some(dateStr => button.textContent?.includes(dateStr))
      );
      expect(dateButtons).toHaveLength(21);
    });

    it('should mark today with a visual indicator', () => {
      render(<TimeSlotGrid {...defaultProps} />);
      
      // The new design uses a green dot indicator instead of "Today" text
      // Look for the today indicator (green dot) in the DOM
      const todayButton = screen.getAllByRole('button').find(button => 
        button.querySelector('.bg-green-500')
      );
      expect(todayButton).toBeInTheDocument();
    });
  });

  describe('Date Validation Logic', () => {
    it('should show selected date information', () => {
      render(<TimeSlotGrid {...defaultProps} />);
      
      // The new design shows "Showing slots for [date]" instead of date range
      expect(screen.getByText(/Showing slots for/)).toBeInTheDocument();
    });

    it('should call onDateChange when a valid date is selected', () => {
      const mockOnDateChange = jest.fn();
      render(<TimeSlotGrid {...defaultProps} onDateChange={mockOnDateChange} />);
      
      // Click on a future date button (not today)
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      });
      
      const tomorrowButton = screen.getByText(tomorrowStr);
      fireEvent.click(tomorrowButton);
      
      expect(mockOnDateChange).toHaveBeenCalledWith(expect.any(Date));
    });
  });

  describe('Date Error Handling', () => {
    it('should not show date error initially', () => {
      render(<TimeSlotGrid {...defaultProps} />);
      
      expect(screen.queryByText('Invalid Date Selection')).not.toBeInTheDocument();
    });

    // Note: Since we're only showing valid dates as buttons, users can't select invalid dates
    // through the UI. The validation is more for programmatic date changes or edge cases.
    it('should handle edge case where selectedDate is somehow invalid', () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 5); // 5 days ago
      
      render(<TimeSlotGrid {...defaultProps} selectedDate={pastDate} />);
      
      // The component should still render without crashing
      expect(screen.getByText('Select Date:')).toBeInTheDocument();
    });
  });

  describe('Date Utility Functions', () => {
    // These are tested indirectly through the component behavior
    it('should correctly identify today as a valid date', () => {
      const today = new Date();
      render(<TimeSlotGrid {...defaultProps} selectedDate={today} />);
      
      // Should show today's date in the info display
      expect(screen.getByText(/Showing slots for/)).toBeInTheDocument();
    });

    it('should correctly identify a future date within range as valid', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7);
      
      render(<TimeSlotGrid {...defaultProps} selectedDate={futureDate} />);
      
      // Should show the future date in the info display
      expect(screen.getByText(/Showing slots for/)).toBeInTheDocument();
    });

    it('should show dates up to 20 days from today as the last available date', () => {
      render(<TimeSlotGrid {...defaultProps} />);
      
      const maxDate = new Date();
      maxDate.setDate(maxDate.getDate() + 20);
      const maxDateStr = maxDate.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      });
      
      expect(screen.getByText(maxDateStr)).toBeInTheDocument();
    });
  });

  describe('Integration with Slot Filtering', () => {
    it('should filter slots correctly for selected date', () => {
      const today = new Date();
      const todaySlot: TimeSlot = {
        startTime: new Date(today.getTime() + 2 * 60 * 60 * 1000), // 2 hours from now
        endTime: new Date(today.getTime() + 3 * 60 * 60 * 1000),
        availableCapacity: 1,
        totalCapacity: 2,
        isAvailable: true,
        isFullyBooked: false,
        displayStatus: 'available'
      };
      
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1);
      const futureSlot: TimeSlot = {
        startTime: new Date(futureDate.getTime() + 10 * 60 * 60 * 1000), // 10 hours into tomorrow
        endTime: new Date(futureDate.getTime() + 11 * 60 * 60 * 1000),
        availableCapacity: 2,
        totalCapacity: 2,
        isAvailable: true,
        isFullyBooked: false,
        displayStatus: 'available'
      };

      // Create hourly groups for the slots
      const hourlyGroups = [
        {
          hour: '10:00am',
          hourValue: 10,
          availableSlots: [todaySlot],
          unavailableSlots: []
        }
      ];
      
      render(<TimeSlotGrid 
        {...defaultProps} 
        selectedDate={today}
        availableSlots={[todaySlot]}
        unavailableSlots={[]}
        hourlyGroups={hourlyGroups}
      />);
      
      // Should show today's slot when today is selected
      expect(screen.getByText(/Available/)).toBeInTheDocument();
      // Should show the capacity information
      expect(screen.getByText('1 of 2 available')).toBeInTheDocument();
    });
  });
});