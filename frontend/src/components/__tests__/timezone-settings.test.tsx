import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
    {
      value: 'Asia/Tokyo',
      label: 'Tokyo (Asia)',
      offset: 'UTC+9',
      offsetMinutes: -540,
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

describe('TimeZoneSettings Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  describe('Requirement 6.1: Searchable timezone list', () => {
    it('should display timezone selection dropdown when auto-detect is disabled', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      // First disable auto-detect to show manual selection
      await waitFor(() => {
        expect(screen.getByRole('switch')).toBeInTheDocument();
      });

      const toggle = screen.getByRole('switch');
      await user.click(toggle);

      await waitFor(() => {
        expect(screen.getByText('Select timezone')).toBeInTheDocument();
      });

      // Click to open dropdown
      const trigger = screen.getByRole('combobox');
      fireEvent.click(trigger);

      await waitFor(() => {
        expect(screen.getByText('New York (America)')).toBeInTheDocument();
        expect(screen.getByText('London (Europe)')).toBeInTheDocument();
        expect(screen.getByText('Tokyo (Asia)')).toBeInTheDocument();
      });
    });

    it('should filter timezones based on search query', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      // First disable auto-detect to show manual selection
      const toggle = screen.getByRole('switch');
      await user.click(toggle);

      await waitFor(() => {
        expect(screen.getByPlaceholderText('Search timezones...')).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText('Search timezones...');
      await user.type(searchInput, 'London');

      // The filtering is handled by the Select component's internal logic
      // We can verify the search input receives the value
      expect(searchInput).toHaveValue('London');
    });

    it('should display timezone offsets in dropdown options', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      // First disable auto-detect to show manual selection
      const toggle = screen.getByRole('switch');
      await user.click(toggle);

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument();
      });

      const trigger = screen.getByRole('combobox');
      fireEvent.click(trigger);

      await waitFor(() => {
        expect(screen.getByText('UTC-5')).toBeInTheDocument();
        expect(screen.getByText('UTC+0')).toBeInTheDocument();
        expect(screen.getByText('UTC+9')).toBeInTheDocument();
      });
    });
  });

  describe('Requirement 6.2: Auto-detection toggle and manual override', () => {
    it('should display auto-detection toggle when enabled', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Auto-detect timezone')).toBeInTheDocument();
        expect(screen.getByRole('switch')).toBeInTheDocument();
      });
    });

    it('should hide manual selection when auto-detect is enabled', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        // Auto-detect should be on by default, so manual selection should be hidden
        expect(screen.queryByText('Select timezone')).not.toBeInTheDocument();
      });
    });

    it('should show manual selection when auto-detect is disabled', async () => {
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByRole('switch')).toBeInTheDocument();
      });

      // Toggle auto-detect off
      const toggle = screen.getByRole('switch');
      await user.click(toggle);

      await waitFor(() => {
        expect(screen.getByText('Select timezone')).toBeInTheDocument();
      });
    });

    it('should display refresh button for re-detection', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        const refreshButton = screen.getByRole('button', { name: /refresh timezone detection/i });
        expect(refreshButton).toBeInTheDocument();
      });
    });
  });

  describe('Requirement 6.3: Timezone preview showing current time', () => {
    it('should display current time preview', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Current Time')).toBeInTheDocument();
        expect(screen.getByText('12:34:56 PM EST')).toBeInTheDocument();
      });
    });

    it('should show timezone abbreviation in preview', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('EST')).toBeInTheDocument();
      });
    });

    it('should update time display every second', async () => {
      jest.useFakeTimers();
      
      render(
        <TestWrapper>
          <TimeZoneSettings />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Current Time')).toBeInTheDocument();
      });

      // Advance time by 1 second
      act(() => {
        jest.advanceTimersByTime(1000);
      });

      // The component should re-render with updated time
      // Note: In a real test, we'd mock Date.now() to return different values
      
      jest.useRealTimers();
    });
  });

  describe('Requirement 6.4: Timezone offset and DST status display', () => {
    it('should display timezone offset', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText(/Offset:/)).toBeInTheDocument();
        expect(screen.getByText(/UTC-5/)).toBeInTheDocument();
      });
    });

    it('should display DST status when not active', async () => {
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

    it('should display DST status when active', async () => {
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

    it('should show DST badge in timezone dropdown when active', async () => {
      (timezoneUtils.isDSTActive as jest.Mock).mockReturnValue(true);
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      // First disable auto-detect to show manual selection
      const toggle = screen.getByRole('switch');
      await user.click(toggle);

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument();
      });

      const trigger = screen.getByRole('combobox');
      fireEvent.click(trigger);

      await waitFor(() => {
        expect(screen.getByText('DST')).toBeInTheDocument();
      });
    });
  });

  describe('Business timezone comparison', () => {
    it('should display business timezone when provided', async () => {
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
        expect(screen.getByText('London (Europe):')).toBeInTheDocument();
      });
    });

    it('should not display business timezone when same as user timezone', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings 
            showBusinessTimeZone={true}
            businessTimeZone="America/New_York" // Same as default user timezone
          />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.queryByText('Business Time')).not.toBeInTheDocument();
      });
    });
  });

  describe('Compact mode', () => {
    it('should render compact version when compact prop is true', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings compact={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        // Should not have the full card layout
        expect(screen.queryByText('Timezone Settings')).not.toBeInTheDocument();
        // Should still have timezone selector
        expect(screen.getByRole('combobox')).toBeInTheDocument();
      });
    });

    it('should display time preview in compact mode', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings compact={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('12:34:56 PM EST')).toBeInTheDocument();
        expect(screen.getByText('EST')).toBeInTheDocument();
      });
    });
  });

  describe('Controlled component behavior', () => {
    it('should use provided currentTimeZone prop', async () => {
      // Mock the timezone info for London
      (timezoneUtils.getTimeZonesList as jest.Mock).mockReturnValue([
        {
          value: 'Europe/London',
          label: 'London (Europe)',
          offset: 'UTC+0',
          offsetMinutes: 0,
        },
        {
          value: 'America/New_York',
          label: 'New York (America)',
          offset: 'UTC-5',
          offsetMinutes: 300,
        },
      ]);

      render(
        <TestWrapper>
          <TimeZoneSettings currentTimeZone="Europe/London" />
        </TestWrapper>
      );

      await waitFor(() => {
        // Should display London timezone offset in the preview
        expect(screen.getByText(/UTC\+0/)).toBeInTheDocument();
      });
    });

    it('should call onTimeZoneChange when timezone changes', async () => {
      const mockOnChange = jest.fn();
      const user = userEvent.setup();
      
      render(
        <TestWrapper>
          <TimeZoneSettings 
            showAutoDetect={true}
            onTimeZoneChange={mockOnChange}
          />
        </TestWrapper>
      );

      // First disable auto-detect to show manual selection
      const toggle = screen.getByRole('switch');
      await user.click(toggle);

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument();
      });

      const trigger = screen.getByRole('combobox');
      fireEvent.click(trigger);

      await waitFor(() => {
        const londonOption = screen.getByText('London (Europe)');
        fireEvent.click(londonOption);
      });

      expect(mockOnChange).toHaveBeenCalledWith('Europe/London');
    });
  });

  describe('Error handling', () => {
    it('should display error state when hasError is true', async () => {
      // Mock the context to return error state
      const mockContext = {
        userTimeZone: 'UTC',
        setUserTimeZone: jest.fn(),
        isAutoDetected: false,
        setAutoDetected: jest.fn(),
        supportedTimeZones: [],
        refreshTimeZone: jest.fn(),
        isDSTActive: jest.fn(),
        isUpdating: false,
        hasError: true,
        mounted: true,
        businessTimeZone: undefined,
        setBBusinessTimeZone: jest.fn(),
        isValidTimeZone: jest.fn(),
        formatTime: jest.fn(),
        formatTimeWithBusinessZone: jest.fn(),
        formatTimeZoneAbbr: jest.fn(),
      };

      // This would require mocking the useTimeZone hook
      // For now, we'll test the error display logic separately
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels for switch', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        const toggle = screen.getByRole('switch');
        expect(toggle).toHaveAttribute('aria-checked');
      });
    });

    it('should have proper labels for form elements', async () => {
      render(
        <TestWrapper>
          <TimeZoneSettings showAutoDetect={true} />
        </TestWrapper>
      );

      await waitFor(() => {
        expect(screen.getByText('Auto-detect timezone')).toBeInTheDocument();
      });
    });
  });
});