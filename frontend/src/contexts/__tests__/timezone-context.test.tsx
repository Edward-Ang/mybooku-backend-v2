import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { 
  TimeZoneProvider, 
  useTimeZone, 
  useTimeZoneFormatter, 
  useTimeZoneSelection,
  useBusinessTimeZone 
} from '../timezone-context';

// Mock the timezone utilities
jest.mock('@/lib/timezone-utils', () => ({
  detectUserTimeZone: jest.fn(() => 'America/New_York'),
  formatTimeWithZone: jest.fn((date, tz) => `${date.toISOString()} in ${tz}`),
  formatTimeZoneAbbreviation: jest.fn((tz) => tz === 'America/New_York' ? 'EST' : 'UTC'),
  formatDualTimeZone: jest.fn((date, userTz, bizTz) => `${date.toISOString()} ${userTz}/${bizTz}`),
  isValidTimeZone: jest.fn((tz) => ['America/New_York', 'UTC', 'Europe/London'].includes(tz)),
  getTimeZonesList: jest.fn(() => [
    { value: 'America/New_York', label: 'New York', offset: 'UTC-5', offsetMinutes: 300 },
    { value: 'UTC', label: 'UTC', offset: 'UTC+0', offsetMinutes: 0 },
    { value: 'Europe/London', label: 'London', offset: 'UTC+0', offsetMinutes: 0 },
  ]),
  isDSTActive: jest.fn(() => false),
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

// Test component that uses the timezone context
function TestComponent() {
  const { 
    userTimeZone, 
    setUserTimeZone, 
    formatTime, 
    mounted, 
    isAutoDetected,
    supportedTimeZones 
  } = useTimeZone();

  if (!mounted) return <div>Loading...</div>;

  return (
    <div>
      <div data-testid="user-timezone">{userTimeZone}</div>
      <div data-testid="auto-detected">{isAutoDetected.toString()}</div>
      <div data-testid="supported-count">{supportedTimeZones.length}</div>
      <button 
        onClick={() => setUserTimeZone('UTC')}
        data-testid="set-utc"
      >
        Set UTC
      </button>
      <div data-testid="formatted-time">
        {formatTime(new Date('2025-01-01T12:00:00Z'))}
      </div>
    </div>
  );
}

describe('TimeZoneProvider', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocalStorage.getItem.mockReturnValue(null);
  });

  it('should initialize with detected timezone when no saved preferences', async () => {
    render(
      <TimeZoneProvider>
        <TestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-timezone')).toHaveTextContent('America/New_York');
      expect(screen.getByTestId('auto-detected')).toHaveTextContent('true');
      expect(screen.getByTestId('supported-count')).toHaveTextContent('3');
    });
  });

  it('should load saved timezone preferences from localStorage', async () => {
    const savedPreferences = JSON.stringify({
      version: '1.0.0',
      timeZone: 'Europe/London',
      isAutoDetected: false,
      lastUpdated: new Date().toISOString(),
    });
    
    mockLocalStorage.getItem.mockReturnValue(savedPreferences);

    render(
      <TimeZoneProvider>
        <TestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-timezone')).toHaveTextContent('Europe/London');
      expect(screen.getByTestId('auto-detected')).toHaveTextContent('false');
    });
  });

  it('should update timezone when setUserTimeZone is called', async () => {
    const user = userEvent.setup();
    
    render(
      <TimeZoneProvider>
        <TestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-timezone')).toHaveTextContent('America/New_York');
    });

    await user.click(screen.getByTestId('set-utc'));

    await waitFor(() => {
      expect(screen.getByTestId('user-timezone')).toHaveTextContent('UTC');
      expect(screen.getByTestId('auto-detected')).toHaveTextContent('false');
    });

    expect(mockLocalStorage.setItem).toHaveBeenCalledWith(
      'timezone-preferences',
      expect.stringContaining('"timeZone":"UTC"')
    );
  });

  it('should format time using user timezone', async () => {
    render(
      <TimeZoneProvider>
        <TestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('formatted-time')).toHaveTextContent('2025-01-01T12:00:00.000Z in America/New_York');
    });
  });

  it('should handle corrupted localStorage data gracefully', async () => {
    mockLocalStorage.getItem.mockReturnValue('invalid json');

    render(
      <TimeZoneProvider>
        <TestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-timezone')).toHaveTextContent('America/New_York');
      expect(screen.getByTestId('auto-detected')).toHaveTextContent('true');
    });

    expect(mockLocalStorage.removeItem).toHaveBeenCalledWith('timezone-preferences');
  });
});

describe('useTimeZoneFormatter hook', () => {
  function FormatterTestComponent() {
    const { formatTime, formatTimeWithBusinessZone, formatTimeZoneAbbr, userTimeZone } = useTimeZoneFormatter();
    const testDate = new Date('2025-01-01T12:00:00Z');

    return (
      <div>
        <div data-testid="user-tz">{userTimeZone}</div>
        <div data-testid="format-time">{formatTime(testDate)}</div>
        <div data-testid="format-business">{formatTimeWithBusinessZone(testDate, 'UTC')}</div>
        <div data-testid="format-abbr">{formatTimeZoneAbbr()}</div>
      </div>
    );
  }

  it('should provide formatting methods with timezone context', async () => {
    render(
      <TimeZoneProvider>
        <FormatterTestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-tz')).toHaveTextContent('America/New_York');
      expect(screen.getByTestId('format-time')).toHaveTextContent('2025-01-01T12:00:00.000Z in America/New_York');
      expect(screen.getByTestId('format-business')).toHaveTextContent('2025-01-01T12:00:00.000Z America/New_York/UTC');
      expect(screen.getByTestId('format-abbr')).toHaveTextContent('EST');
    });
  });
});

describe('useTimeZoneSelection hook', () => {
  function SelectionTestComponent() {
    const { 
      userTimeZone, 
      setUserTimeZone, 
      isAutoDetected, 
      setAutoDetected, 
      supportedTimeZones,
      refreshTimeZone,
      isValidTimeZone 
    } = useTimeZoneSelection();

    return (
      <div>
        <div data-testid="user-tz">{userTimeZone}</div>
        <div data-testid="auto-detected">{isAutoDetected.toString()}</div>
        <div data-testid="supported-count">{supportedTimeZones.length}</div>
        <div data-testid="is-valid-utc">{isValidTimeZone('UTC').toString()}</div>
        <div data-testid="is-valid-invalid">{isValidTimeZone('Invalid/Zone').toString()}</div>
        <button onClick={() => setUserTimeZone('UTC')} data-testid="set-utc">Set UTC</button>
        <button onClick={() => setAutoDetected(true)} data-testid="set-auto">Set Auto</button>
        <button onClick={refreshTimeZone} data-testid="refresh">Refresh</button>
      </div>
    );
  }

  it('should provide timezone selection methods', async () => {
    const user = userEvent.setup();
    
    render(
      <TimeZoneProvider>
        <SelectionTestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-tz')).toHaveTextContent('America/New_York');
      expect(screen.getByTestId('auto-detected')).toHaveTextContent('true');
      expect(screen.getByTestId('supported-count')).toHaveTextContent('3');
      expect(screen.getByTestId('is-valid-utc')).toHaveTextContent('true');
      expect(screen.getByTestId('is-valid-invalid')).toHaveTextContent('false');
    });

    await user.click(screen.getByTestId('set-utc'));

    await waitFor(() => {
      expect(screen.getByTestId('user-tz')).toHaveTextContent('UTC');
      expect(screen.getByTestId('auto-detected')).toHaveTextContent('false');
    });
  });
});

describe('useBusinessTimeZone hook', () => {
  function BusinessTimeZoneTestComponent() {
    const { 
      businessTimeZone, 
      setBBusinessTimeZone, 
      formatTimeWithBusinessZone, 
      userTimeZone,
      hasDifferentTimeZones 
    } = useBusinessTimeZone();

    const testDate = new Date('2025-01-01T12:00:00Z');

    return (
      <div>
        <div data-testid="user-tz">{userTimeZone}</div>
        <div data-testid="business-tz">{businessTimeZone || 'none'}</div>
        <div data-testid="has-different">{hasDifferentTimeZones.toString()}</div>
        <div data-testid="format-business">{formatTimeWithBusinessZone(testDate)}</div>
        <button 
          onClick={() => setBBusinessTimeZone('UTC')} 
          data-testid="set-business-utc"
        >
          Set Business UTC
        </button>
      </div>
    );
  }

  it('should handle business timezone context', async () => {
    const user = userEvent.setup();
    
    render(
      <TimeZoneProvider>
        <BusinessTimeZoneTestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-tz')).toHaveTextContent('America/New_York');
      expect(screen.getByTestId('business-tz')).toHaveTextContent('none');
      expect(screen.getByTestId('has-different')).toHaveTextContent('false');
      expect(screen.getByTestId('format-business')).toHaveTextContent('2025-01-01T12:00:00.000Z in America/New_York');
    });

    await user.click(screen.getByTestId('set-business-utc'));

    await waitFor(() => {
      expect(screen.getByTestId('business-tz')).toHaveTextContent('UTC');
      expect(screen.getByTestId('has-different')).toHaveTextContent('true');
      expect(screen.getByTestId('format-business')).toHaveTextContent('2025-01-01T12:00:00.000Z America/New_York/UTC');
    });
  });
});

describe('Error handling', () => {
  it('should throw error when useTimeZone is used outside provider', () => {
    const TestComponentWithoutProvider = () => {
      useTimeZone();
      return <div>Test</div>;
    };

    // Suppress console.error for this test
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => {
      render(<TestComponentWithoutProvider />);
    }).toThrow('useTimeZone must be used within a TimeZoneProvider');

    consoleSpy.mockRestore();
  });

  it('should handle localStorage unavailability gracefully', async () => {
    // Mock localStorage to throw an error
    const originalLocalStorage = window.localStorage;
    Object.defineProperty(window, 'localStorage', {
      value: {
        getItem: jest.fn(() => { throw new Error('localStorage unavailable'); }),
        setItem: jest.fn(() => { throw new Error('localStorage unavailable'); }),
        removeItem: jest.fn(),
      },
    });

    render(
      <TimeZoneProvider>
        <TestComponent />
      </TimeZoneProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('user-timezone')).toHaveTextContent('America/New_York');
    });

    // Restore localStorage
    Object.defineProperty(window, 'localStorage', {
      value: originalLocalStorage,
    });
  });
});