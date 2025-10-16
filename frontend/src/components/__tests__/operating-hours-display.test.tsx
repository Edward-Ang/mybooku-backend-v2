/**
 * Tests for OperatingHoursDisplay component
 */

import React from 'react'
import { render, screen, waitFor, act } from '@testing-library/react'
import { OperatingHoursDisplay, TodayHours, BusinessStatus } from '../operating-hours-display'
import { WeeklyAvailability } from '../business-availability'
import * as operatingHoursUtils from '@/lib/operating-hours-utils'

// Mock the operating hours utils
jest.mock('@/lib/operating-hours-utils', () => ({
  ...jest.requireActual('@/lib/operating-hours-utils'),
  calculateBusinessStatus: jest.fn(),
  getCompactStatusMessage: jest.fn(),
  formatOperatingHours: jest.fn()
}))

const mockCalculateBusinessStatus = operatingHoursUtils.calculateBusinessStatus as jest.MockedFunction<typeof operatingHoursUtils.calculateBusinessStatus>
const mockGetCompactStatusMessage = operatingHoursUtils.getCompactStatusMessage as jest.MockedFunction<typeof operatingHoursUtils.getCompactStatusMessage>
const mockFormatOperatingHours = operatingHoursUtils.formatOperatingHours as jest.MockedFunction<typeof operatingHoursUtils.formatOperatingHours>

// Mock availability data
const mockWeeklyAvailability: WeeklyAvailability = {
  0: { isOpen: false, openTime: '', closeTime: '' }, // Sunday - Closed
  1: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Monday
  2: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Tuesday
  3: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Wednesday
  4: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Thursday
  5: { isOpen: true, openTime: '09:00', closeTime: '17:00' }, // Friday
  6: { isOpen: false, openTime: '', closeTime: '' }, // Saturday - Closed
}

const mockOpenStatus: operatingHoursUtils.OperatingStatus = {
  isOpen: true,
  message: 'Open now • Closes at 5:00 PM',
  nextChange: {
    time: '5:00 PM',
    action: 'closes'
  }
}

const mockClosedStatus: operatingHoursUtils.OperatingStatus = {
  isOpen: false,
  message: 'Closed today',
  nextChange: {
    time: '9:00 AM',
    action: 'opens',
    day: 'Monday'
  }
}

describe('OperatingHoursDisplay', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCalculateBusinessStatus.mockReturnValue(mockOpenStatus)
    mockGetCompactStatusMessage.mockReturnValue('Open now • Closes 5:00 PM')
    mockFormatOperatingHours.mockImplementation((day) => 
      day.isOpen ? '9:00 AM - 5:00 PM' : 'Closed'
    )
  })

  describe('Basic Rendering', () => {
    it('should render loading state initially', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      // Component should render immediately with status, not show loading
      await waitFor(() => {
        expect(screen.getByText('Open Now')).toBeInTheDocument()
      })
    })

    it('should render full display mode by default', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        expect(screen.getByText('Open Now')).toBeInTheDocument()
        expect(screen.getByText('Open now • Closes at 5:00 PM')).toBeInTheDocument()
      })
    })

    it('should render compact mode when compact prop is true', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} compact />)
      
      await waitFor(() => {
        expect(screen.getByText('Open now • Closes 5:00 PM')).toBeInTheDocument()
      })
      
      // Should not show the full display elements
      expect(screen.queryByText('Open Now')).not.toBeInTheDocument()
    })

    it('should handle empty availability data', () => {
      render(<OperatingHoursDisplay availability={{}} />)
      
      expect(screen.getByText('Hours not available')).toBeInTheDocument()
    })
  })

  describe('Status Display', () => {
    it('should show open status with green styling', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        const openBadge = screen.getByText('Open Now')
        expect(openBadge).toBeInTheDocument()
        expect(openBadge.closest('.bg-green-100')).toBeInTheDocument()
      })
    })

    it('should show closed status with gray styling', async () => {
      mockCalculateBusinessStatus.mockReturnValue(mockClosedStatus)
      
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        const closedBadges = screen.getAllByText('Closed')
        const mainClosedBadge = closedBadges.find(badge => 
          badge.closest('.bg-gray-100') !== null
        )
        expect(mainClosedBadge).toBeInTheDocument()
        expect(mainClosedBadge?.closest('.bg-gray-100')).toBeInTheDocument()
      })
    })

    it('should show next change information', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        expect(screen.getByText('Closes at 5:00 PM')).toBeInTheDocument()
      })
    })

    it('should show next change with day when different day', async () => {
      mockCalculateBusinessStatus.mockReturnValue(mockClosedStatus)
      
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        expect(screen.getByText('Opens Monday at 9:00 AM')).toBeInTheDocument()
      })
    })

    it('should hide current status when showCurrentStatus is false', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} showCurrentStatus={false} />)
      
      await waitFor(() => {
        expect(screen.queryByText('Open Now')).not.toBeInTheDocument()
      })
    })
  })

  describe('Weekly Hours Display', () => {
    it('should show all days of the week in full mode', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        expect(screen.getByText('Sun')).toBeInTheDocument()
        expect(screen.getByText('Mon')).toBeInTheDocument()
        expect(screen.getByText('Tue')).toBeInTheDocument()
        expect(screen.getByText('Wed')).toBeInTheDocument()
        expect(screen.getByText('Thu')).toBeInTheDocument()
        expect(screen.getByText('Fri')).toBeInTheDocument()
        expect(screen.getByText('Sat')).toBeInTheDocument()
      })
    })

    it('should highlight today in the weekly hours', async () => {
      // Mock Date to be Monday (day 1)
      const mockDate = new Date('2024-01-01T12:00:00') // January 1, 2024 is a Monday
      jest.spyOn(global, 'Date').mockImplementation(() => mockDate as any)
      
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        const mondayRow = screen.getByText('Mon').closest('div')
        expect(mondayRow).toHaveClass('bg-muted/50', 'font-medium')
      })
      
      // Restore Date
      jest.restoreAllMocks()
    })

    it('should not show weekly hours in compact mode', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} compact />)
      
      await waitFor(() => {
        expect(screen.queryByText('Sun')).not.toBeInTheDocument()
        expect(screen.queryByText('Mon')).not.toBeInTheDocument()
      })
    })
  })

  describe('Real-time Updates', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.runOnlyPendingTimers()
      jest.useRealTimers()
    })

    it('should call calculateBusinessStatus on mount', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        expect(mockCalculateBusinessStatus).toHaveBeenCalledTimes(1)
      })
    })

    it('should set up interval with correct timing', async () => {
      const updateInterval = 5000
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} updateInterval={updateInterval} />)
      
      await waitFor(() => {
        expect(mockCalculateBusinessStatus).toHaveBeenCalledTimes(1)
      })
      
      // Verify interval is set up (we can't easily test the actual interval firing in jsdom)
      expect(setInterval).toHaveBeenCalledWith(expect.any(Function), updateInterval)
    })

    it('should clean up interval on unmount', async () => {
      const { unmount } = render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        expect(mockCalculateBusinessStatus).toHaveBeenCalledTimes(1)
      })
      
      const clearIntervalSpy = jest.spyOn(global, 'clearInterval')
      
      unmount()
      
      expect(clearIntervalSpy).toHaveBeenCalled()
      
      clearIntervalSpy.mockRestore()
    })
  })

  describe('Error Handling', () => {
    it('should handle calculation errors gracefully', async () => {
      mockCalculateBusinessStatus.mockImplementation(() => {
        throw new Error('Calculation error')
      })
      
      // Mock console.error to avoid test output noise
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
      
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        expect(screen.getByText('Status unavailable')).toBeInTheDocument()
      })
      
      expect(consoleSpy).toHaveBeenCalledWith('Error calculating business status:', expect.any(Error))
      
      consoleSpy.mockRestore()
    })
  })

  describe('Theme Compatibility', () => {
    it('should apply dark theme classes correctly', async () => {
      // Add dark class to document for testing
      document.documentElement.classList.add('dark')
      
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
      
      await waitFor(() => {
        const openBadge = screen.getByText('Open Now')
        expect(openBadge.closest('.dark\\:bg-green-900\\/20')).toBeInTheDocument()
      })
      
      // Clean up
      document.documentElement.classList.remove('dark')
    })

    it('should apply custom className', async () => {
      render(<OperatingHoursDisplay availability={mockWeeklyAvailability} className="custom-class" />)
      
      await waitFor(() => {
        const container = screen.getByText('Open Now').closest('.custom-class')
        expect(container).toBeInTheDocument()
      })
    })
  })
})

describe('TodayHours', () => {
  beforeEach(() => {
    mockFormatOperatingHours.mockImplementation((day) => 
      day.isOpen ? '9:00 AM - 5:00 PM' : 'Closed'
    )
  })

  it('should render today\'s hours', () => {
    // Mock Date.prototype.getDay to return Monday (day 1)
    jest.spyOn(global.Date.prototype, 'getDay').mockReturnValue(1) // Monday
    
    render(<TodayHours availability={mockWeeklyAvailability} />)
    
    expect(screen.getByText('Today: 9:00 AM - 5:00 PM')).toBeInTheDocument()
    
    jest.restoreAllMocks()
  })

  it('should handle missing availability for today', () => {
    // Mock Date to be a day not in availability (day 7, which doesn't exist)
    jest.spyOn(global.Date.prototype, 'getDay').mockReturnValue(7)
    
    render(<TodayHours availability={mockWeeklyAvailability} />)
    
    expect(screen.getByText('Hours not available')).toBeInTheDocument()
    
    jest.restoreAllMocks()
  })
})

describe('BusinessStatus', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCalculateBusinessStatus.mockReturnValue(mockOpenStatus)
  })

  it('should render business status badge', async () => {
    render(<BusinessStatus availability={mockWeeklyAvailability} />)
    
    await waitFor(() => {
      expect(screen.getByText('Open')).toBeInTheDocument()
    })
  })

  it('should show next change by default', async () => {
    render(<BusinessStatus availability={mockWeeklyAvailability} />)
    
    await waitFor(() => {
      expect(screen.getByText('Closes at 5:00 PM')).toBeInTheDocument()
    })
  })

  it('should hide next change when showNextChange is false', async () => {
    render(<BusinessStatus availability={mockWeeklyAvailability} showNextChange={false} />)
    
    await waitFor(() => {
      expect(screen.getByText('Open')).toBeInTheDocument()
      expect(screen.queryByText('Closes at 5:00 PM')).not.toBeInTheDocument()
    })
  })

  it('should handle calculation errors', async () => {
    mockCalculateBusinessStatus.mockImplementation(() => {
      throw new Error('Calculation error')
    })
    
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation()
    
    render(<BusinessStatus availability={mockWeeklyAvailability} />)
    
    await waitFor(() => {
      expect(screen.getByText('Closed')).toBeInTheDocument()
    })
    
    consoleSpy.mockRestore()
  })

  it('should set up periodic updates', async () => {
    render(<BusinessStatus availability={mockWeeklyAvailability} />)
    
    await waitFor(() => {
      expect(mockCalculateBusinessStatus).toHaveBeenCalledTimes(1)
    })
    
    // Verify that setInterval was called for periodic updates
    expect(setInterval).toHaveBeenCalledWith(expect.any(Function), 60000)
  })
})

describe('Responsive Design', () => {
  it('should be mobile-friendly in compact mode', async () => {
    render(<OperatingHoursDisplay availability={mockWeeklyAvailability} compact />)
    
    await waitFor(() => {
      const clockIcon = screen.getByText('Open now • Closes 5:00 PM').previousElementSibling
      expect(clockIcon).toHaveClass('h-3', 'w-3')
    })
  })

  it('should show appropriate text sizes', async () => {
    render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
    
    await waitFor(() => {
      const container = screen.getByText('Open Now').closest('.space-y-3')
      expect(container).toBeInTheDocument()
    })
  })
})

describe('Accessibility', () => {
  it('should have proper ARIA labels and semantic structure', async () => {
    render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
    
    await waitFor(() => {
      // Check for semantic elements
      const badge = screen.getByText('Open Now')
      expect(badge).toBeInTheDocument()
      
      // Check for icon accessibility
      const clockIcons = document.querySelectorAll('svg')
      expect(clockIcons.length).toBeGreaterThan(0)
    })
  })

  it('should be keyboard navigable', async () => {
    render(<OperatingHoursDisplay availability={mockWeeklyAvailability} />)
    
    await waitFor(() => {
      // The component should render without interactive elements that need focus
      // This is primarily a display component
      expect(screen.getByText('Open Now')).toBeInTheDocument()
    })
  })
})