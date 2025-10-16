import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { TimeZoneSettings } from '../timezone-settings';
import { TimeZoneProvider } from '@/contexts/timezone-context';
import * as timezoneUtils from '@/lib/timezone-utils';

// Mock the timezone utilities
jest.mock('@/lib/timezone-utils', () => ({
  detectUserTimeZone: jest.fn(() => 'America/New_York'),
  formatTimeWithZone: jest.fn((date, timeZone) => `12:34:56 PM EST`),
  formatTimeZoneAbbreviation: jest.fn(() => 'EST'),
  isDSTActive: jest.fn(() => false),
  getCurrentTimeInTimeZone: jest.fn(() => new Date('2025-01-15T12:34:56Z')),
  isValidTimeZone: jest.fn(() => true),
  getTimeZonesList: jest.fn(() => [
    {
      value: 'America/New_York',
      label: 'New York (America)',
      offset: 'UTC-5',
      offsetMinutes: 300,
    },
    {
      value: 'Europe/London',
      label: 'London (Europe)',
      offset: 'UTC+0',
      offsetMinutes: 0,
    },
  ]),
}));

// Mock localStorage
const mockLocalStorage = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
};
Object.defineProperty(window, 'localStorage', {
  value: mockLocalStorage,
});

// Test wrapper with TimeZoneProvider
const TestWrapper = ({ children }: { children: React.ReactNode }) => (
  <TimeZoneProvider>{children}</TimeZoneProvider>
);

describe('TimeZoneSettings Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  it('should render without crashing', async () => {
    render(
      <TestWrapper>
        <TimeZoneSettings />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Timezone Settings')).toBeInTheDocument();
    });
  });

  it('should display all required elements', async () => {
    render(
      <TestWrapper>
        <TimeZoneSettings showAutoDetect={true} showBusinessTimeZone={true} businessTimeZone="Europe/London" />
      </TestWrapper>
    );

    await waitFor(() => {
      // Main title
      expect(screen.getByText('Timezone Settings')).toBeInTheDocument();
      
      // Auto-detect section
      expect(screen.getByText('Auto-detect timezone')).toBeInTheDocument();
      expect(screen.getByRole('switch')).toBeInTheDocument();
      
      // Current time preview
      expect(screen.getByText('Current Time')).toBeInTheDocument();
      expect(screen.getByText('12:34:56 PM EST')).toBeInTheDocument();
      
      // Timezone info
      expect(screen.getByText(/Offset:/)).toBeInTheDocument();
      expect(screen.getByText('EST')).toBeInTheDocument();
    });
  });

  it('should render compact mode correctly', async () => {
    render(
      <TestWrapper>
        <TimeZoneSettings compact={true} />
      </TestWrapper>
    );

    await waitFor(() => {
      // Should not have the full card layout
      expect(screen.queryByText('Timezone Settings')).not.toBeInTheDocument();
      
      // Should still have timezone selector and time display
      expect(screen.getByRole('combobox')).toBeInTheDocument();
      expect(screen.getByText('12:34:56 PM EST')).toBeInTheDocument();
    });
  });

  it('should handle controlled mode', async () => {
    const mockOnChange = jest.fn();
    
    render(
      <TestWrapper>
        <TimeZoneSettings 
          currentTimeZone="Europe/London"
          onTimeZoneChange={mockOnChange}
          showAutoDetect={false}
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Timezone Settings')).toBeInTheDocument();
      // Should show manual selection when auto-detect is disabled
      expect(screen.getByText('Select timezone')).toBeInTheDocument();
    });
  });

  it('should display business timezone comparison when provided', async () => {
    render(
      <TestWrapper>
        <TimeZoneSettings 
          showBusinessTimeZone={true}
          businessTimeZone="Europe/London"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Business Time')).toBeInTheDocument();
    });
  });

  it('should handle DST status display', async () => {
    // Test with DST active
    (timezoneUtils.isDSTActive as jest.Mock).mockReturnValue(true);
    
    render(
      <TestWrapper>
        <TimeZoneSettings />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('DST Active')).toBeInTheDocument();
    });
  });

  it('should handle DST status display when not active', async () => {
    // Test with DST not active
    (timezoneUtils.isDSTActive as jest.Mock).mockReturnValue(false);
    
    render(
      <TestWrapper>
        <TimeZoneSettings />
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Standard Time')).toBeInTheDocument();
    });
  });

  it('should validate all requirements are met', async () => {
    render(
      <TestWrapper>
        <TimeZoneSettings 
          showAutoDetect={true}
          showBusinessTimeZone={true}
          businessTimeZone="Europe/London"
        />
      </TestWrapper>
    );

    await waitFor(() => {
      // Requirement 6.1: Searchable timezone list
      expect(screen.getByRole('combobox')).toBeInTheDocument(); // Will be visible when auto-detect is off
      
      // Requirement 6.2: Auto-detection toggle and manual override
      expect(screen.getByText('Auto-detect timezone')).toBeInTheDocument();
      expect(screen.getByRole('switch')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /refresh timezone detection/i })).toBeInTheDocument();
      
      // Requirement 6.3: Timezone preview showing current time
      expect(screen.getByText('Current Time')).toBeInTheDocument();
      expect(screen.getByText('12:34:56 PM EST')).toBeInTheDocument();
      
      // Requirement 6.4: Timezone offset and DST status display
      expect(screen.getByText(/Offset:/)).toBeInTheDocument();
      expect(screen.getByText(/UTC-5/)).toBeInTheDocument();
      expect(screen.getByText(/Standard Time|DST Active/)).toBeInTheDocument();
    });
  });
});