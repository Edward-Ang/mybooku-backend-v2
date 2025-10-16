import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BookingConfirmationModal } from '../booking/booking-confirmation-modal';
import { BookingWithTimeZone } from '@/lib/api';

const mockBooking: BookingWithTimeZone = {
  id: 'booking-123',
  businessId: 'business-123',
  serviceId: 'service-123',
  customerName: 'John Doe',
  customerEmail: 'john@example.com',
  customerPhone: '+1234567890',
  startTime: new Date('2025-03-15T14:00:00.000Z'),
  endTime: new Date('2025-03-15T15:00:00.000Z'),
  businessTimeZone: 'America/Los_Angeles',
  userTimeZone: 'America/New_York',
  status: 'PENDING' as any,
  paymentStatus: 'UNPAID' as any,
  createdAt: new Date(),
  updatedAt: new Date(),
  displayTimes: {
    startTime: {
      utc: '2025-03-15T14:00:00.000Z',
      local: '2025-03-15T07:00:00.000Z',
      timeZone: 'America/Los_Angeles',
      abbreviation: 'PST',
      formatted: 'Saturday, March 15, 2025 at 7:00 AM'
    },
    endTime: {
      utc: '2025-03-15T15:00:00.000Z',
      local: '2025-03-15T08:00:00.000Z',
      timeZone: 'America/Los_Angeles',
      abbreviation: 'PST',
      formatted: '8:00 AM'
    },
    businessTime: {
      startTime: '7:00 AM',
      endTime: '8:00 AM',
      timeZone: 'America/Los_Angeles',
      abbreviation: 'PST'
    },
    userTime: {
      startTime: '10:00 AM',
      endTime: '11:00 AM',
      timeZone: 'America/New_York',
      abbreviation: 'EST'
    }
  },
  timeZoneInfo: {
    business: {
      timeZone: 'America/Los_Angeles',
      abbreviation: 'PST',
      offset: -8,
      isDST: false
    },
    user: {
      timeZone: 'America/New_York',
      abbreviation: 'EST',
      offset: -5,
      isDST: false
    },
    hasDifferentTimeZones: true
  }
};

describe('BookingConfirmationModal', () => {
  const mockOnClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should render booking confirmation with timezone information', () => {
    render(
      <BookingConfirmationModal
        isOpen={true}
        onClose={mockOnClose}
        booking={mockBooking}
        serviceName="Test Service"
      />
    );

    expect(screen.getByText('Booking Confirmed!')).toBeInTheDocument();
    expect(screen.getByText('Test Service')).toBeInTheDocument();
    expect(screen.getByText('John Doe')).toBeInTheDocument();
    expect(screen.getByText('john@example.com')).toBeInTheDocument();
    expect(screen.getByText('+1234567890')).toBeInTheDocument();
  });

  it('should show different timezone information when user and business timezones differ', () => {
    render(
      <BookingConfirmationModal
        isOpen={true}
        onClose={mockOnClose}
        booking={mockBooking}
        serviceName="Test Service"
      />
    );

    expect(screen.getByText('Your local time:')).toBeInTheDocument();
    expect(screen.getByText('10:00 AM - 11:00 AM EST')).toBeInTheDocument();
    expect(screen.getByText('Business timezone: America/Los_Angeles (PST)')).toBeInTheDocument();
    expect(screen.getByText('Your timezone: America/New_York (EST)')).toBeInTheDocument();
  });

  it('should call onClose when close button is clicked', () => {
    render(
      <BookingConfirmationModal
        isOpen={true}
        onClose={mockOnClose}
        booking={mockBooking}
        serviceName="Test Service"
      />
    );

    fireEvent.click(screen.getByText('Close'));
    expect(mockOnClose).toHaveBeenCalledTimes(1);
  });

  it('should not render when isOpen is false', () => {
    render(
      <BookingConfirmationModal
        isOpen={false}
        onClose={mockOnClose}
        booking={mockBooking}
        serviceName="Test Service"
      />
    );

    expect(screen.queryByText('Booking Confirmed!')).not.toBeInTheDocument();
  });

  it('should render Google Calendar button', () => {
    // Mock window.open
    const originalOpen = window.open;
    window.open = jest.fn();

    render(
      <BookingConfirmationModal
        isOpen={true}
        onClose={mockOnClose}
        booking={mockBooking}
        serviceName="Test Service"
        businessName="Test Business"
        businessAddress="123 Test St, Test City, TS 12345"
      />
    );

    const calendarButton = screen.getByText('Add to Google Calendar');
    expect(calendarButton).toBeInTheDocument();

    // Click the button
    fireEvent.click(calendarButton);

    // Verify window.open was called with a Google Calendar URL
    expect(window.open).toHaveBeenCalledWith(
      expect.stringContaining('https://calendar.google.com/calendar/render?'),
      '_blank'
    );

    // Restore window.open
    window.open = originalOpen;
  });

  it('should generate correct calendar link with business information', () => {
    const originalOpen = window.open;
    window.open = jest.fn();

    render(
      <BookingConfirmationModal
        isOpen={true}
        onClose={mockOnClose}
        booking={mockBooking}
        serviceName="Pet Grooming"
        businessName="Paws Salon"
        businessAddress="123 Pet St"
      />
    );

    const calendarButton = screen.getByText('Add to Google Calendar');
    fireEvent.click(calendarButton);

    expect(window.open).toHaveBeenCalledWith(
      expect.stringContaining('text=Pet+Grooming+-+Paws+Salon'),
      '_blank'
    );
    expect(window.open).toHaveBeenCalledWith(
      expect.stringContaining('location=123+Pet+St'),
      '_blank'
    );

    window.open = originalOpen;
  });
});