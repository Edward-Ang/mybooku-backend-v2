import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BusinessAvailability, createDefaultWeeklyAvailability, validateWeeklyAvailability } from '../business/business-availability'
import type { WeeklyAvailability } from '../business/business-availability'

// Mock the UI components
jest.mock('@/components/ui/card', () => ({
  Card: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardContent: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardDescription: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardHeader: ({ children, className }: any) => <div className={className}>{children}</div>,
  CardTitle: ({ children, className }: any) => <h3 className={className}>{children}</h3>
}))

jest.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, className }: any) => (
    <div className={`alert ${variant} ${className}`}>{children}</div>
  ),
  AlertDescription: ({ children, className }: any) => <div className={className}>{children}</div>
}))

// Mock the day-availability-row component with more realistic behavior
jest.mock('../day-availability-row', () => ({
  DayAvailabilityRow: ({ day, dayName, availability, onChange, disabled, className }: any) => {
    const handleToggle = () => {
      onChange({
        ...availability,
        isOpen: !availability.isOpen,
        openTime: !availability.isOpen ? '09:00' : availability.openTime,
        closeTime: !availability.isOpen ? '17:00' : availability.closeTime
      })
    }

    const handleOpenTimeChange = (e: any) => {
      onChange({
        ...availability,
        openTime: e.target.value
      })
    }

    const handleCloseTimeChange = (e: any) => {
      onChange({
        ...availability,
        closeTime: e.target.value
      })
    }

    return (
      <div 
        data-testid={`day-row-${day}`}
        className={className}
      >
        <span data-testid={`day-name-${day}`}>{dayName}</span>
        <button
          data-testid={`toggle-${day}`}
          onClick={handleToggle}
          disabled={disabled}
        >
          {availability.isOpen ? 'Open' : 'Closed'}
        </button>
        {availability.isOpen && (
          <div>
            <input
              data-testid={`open-time-${day}`}
              value={availability.openTime}
              onChange={handleOpenTimeChange}
              disabled={disabled}
            />
            <input
              data-testid={`close-time-${day}`}
              value={availability.closeTime}
              onChange={handleCloseTimeChange}
              disabled={disabled}
            />
          </div>
        )}
      </div>
    )
  },
  validateDayAvailability: (availability: any) => {
    const errors: any[] = []
    if (availability.isOpen) {
      if (!availability.openTime) {
        errors.push({ field: 'openTime', message: 'Open time is required' })
      }
      if (!availability.closeTime) {
        errors.push({ field: 'closeTime', message: 'Close time is required' })
      }
      if (availability.openTime && availability.closeTime && availability.openTime >= availability.closeTime) {
        errors.push({ field: 'timeRange', message: 'Close time must be after open time' })
      }
    }
    return errors
  },
  createDefaultDayAvailability: jest.fn((isOpen = true) => ({
    isOpen,
    openTime: isOpen ? '09:00' : '',
    closeTime: isOpen ? '17:00' : ''
  })),
  getDayName: jest.fn((day: number) => {
    const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    return names[day] || 'Unknown'
  })
}))

describe('BusinessAvailability Integration Tests', () => {
  const user = userEvent.setup()

  describe('Form Integration Scenarios', () => {
    it('handles complete form workflow - create business with availability', async () => {
      const mockOnChange = jest.fn()
      const initialAvailability = createDefaultWeeklyAvailability()

      render(
        <BusinessAvailability
          value={initialAvailability}
          onChange={mockOnChange}
        />
      )

      // Verify initial state - weekdays should be open, weekends closed
      expect(screen.getByTestId('toggle-0')).toHaveTextContent('Closed') // Sunday
      expect(screen.getByTestId('toggle-1')).toHaveTextContent('Open')   // Monday
      expect(screen.getByTestId('toggle-6')).toHaveTextContent('Closed') // Saturday

      // Open Sunday
      fireEvent.click(screen.getByTestId('toggle-0'))
      
      await waitFor(() => {
        expect(mockOnChange).toHaveBeenCalledWith({
          ...initialAvailability,
          0: {
            isOpen: true,
            openTime: '09:00',
            closeTime: '17:00'
          }
        })
      })
    })

    it('handles edit business scenario with pre-populated data', async () => {
      const mockOnChange = jest.fn()
      
      // Simulate existing business data from API
      const existingAvailability: WeeklyAvailability = {
        0: { isOpen: false, openTime: '', closeTime: '' },
        1: { isOpen: true, openTime: '08:00', closeTime: '18:00' },
        2: { isOpen: true, openTime: '08:00', closeTime: '18:00' },
        3: { isOpen: true, openTime: '08:00', closeTime: '18:00' },
        4: { isOpen: true, openTime: '08:00', closeTime: '18:00' },
        5: { isOpen: true, openTime: '08:00', closeTime: '16:00' },
        6: { isOpen: false, openTime: '', closeTime: '' }
      }

      render(
        <BusinessAvailability
          value={existingAvailability}
          onChange={mockOnChange}
        />
      )

      // Verify pre-populated data
      expect(screen.getByTestId('open-time-1')).toHaveValue('08:00')
      expect(screen.getByTestId('close-time-1')).toHaveValue('18:00')
      expect(screen.getByTestId('close-time-5')).toHaveValue('16:00')

      // Modify Friday hours
      fireEvent.change(screen.getByTestId('close-time-5'), { target: { value: '17:00' } })

      await waitFor(() => {
        expect(mockOnChange).toHaveBeenCalledWith({
          ...existingAvailability,
          5: {
            ...existingAvailability[5],
            closeTime: '17:00'
          }
        })
      })
    })

    it('validates business rules in real-time', async () => {
      const mockOnChange = jest.fn()
      
      // Start with one day open
      const oneOpenDay: WeeklyAvailability = {
        0: { isOpen: false, openTime: '', closeTime: '' },
        1: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
        2: { isOpen: false, openTime: '', closeTime: '' },
        3: { isOpen: false, openTime: '', closeTime: '' },
        4: { isOpen: false, openTime: '', closeTime: '' },
        5: { isOpen: false, openTime: '', closeTime: '' },
        6: { isOpen: false, openTime: '', closeTime: '' }
      }

      const { rerender } = render(
        <BusinessAvailability
          value={oneOpenDay}
          onChange={mockOnChange}
        />
      )

      // Should not show error with one day open
      expect(screen.queryByText('At least one day must be open for business')).not.toBeInTheDocument()

      // Close the last open day
      fireEvent.click(screen.getByTestId('toggle-1'))

      // Simulate the parent component updating state
      const allClosed: WeeklyAvailability = {
        0: { isOpen: false, openTime: '', closeTime: '' },
        1: { isOpen: false, openTime: '', closeTime: '' },
        2: { isOpen: false, openTime: '', closeTime: '' },
        3: { isOpen: false, openTime: '', closeTime: '' },
        4: { isOpen: false, openTime: '', closeTime: '' },
        5: { isOpen: false, openTime: '', closeTime: '' },
        6: { isOpen: false, openTime: '', closeTime: '' }
      }

      rerender(
        <BusinessAvailability
          value={allClosed}
          onChange={mockOnChange}
        />
      )

      // Should show business rule error
      expect(screen.getByText('At least one day must be open for business')).toBeInTheDocument()
    })

    it('handles disabled state correctly', () => {
      const mockOnChange = jest.fn()
      const availability = createDefaultWeeklyAvailability()

      render(
        <BusinessAvailability
          value={availability}
          onChange={mockOnChange}
          disabled={true}
        />
      )

      // All toggles should be disabled
      for (let i = 0; i < 7; i++) {
        expect(screen.getByTestId(`toggle-${i}`)).toBeDisabled()
      }

      // Time inputs should be disabled for open days
      expect(screen.getByTestId('open-time-1')).toBeDisabled()
      expect(screen.getByTestId('close-time-1')).toBeDisabled()

      // Clicking should not trigger onChange
      fireEvent.click(screen.getByTestId('toggle-0'))
      expect(mockOnChange).not.toHaveBeenCalled()
    })
  })

  describe('Responsive Behavior', () => {
    it('maintains functionality across different viewport sizes', () => {
      const mockOnChange = jest.fn()
      const availability = createDefaultWeeklyAvailability()

      // Mock different viewport sizes
      const originalInnerWidth = window.innerWidth

      // Test mobile viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 375,
      })

      const { rerender } = render(
        <BusinessAvailability
          value={availability}
          onChange={mockOnChange}
        />
      )

      // Component should still render all days
      for (let i = 0; i < 7; i++) {
        expect(screen.getByTestId(`day-row-${i}`)).toBeInTheDocument()
      }

      // Test tablet viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: 768,
      })

      rerender(
        <BusinessAvailability
          value={availability}
          onChange={mockOnChange}
        />
      )

      // Functionality should remain the same
      fireEvent.click(screen.getByTestId('toggle-0'))
      expect(mockOnChange).toHaveBeenCalled()

      // Restore original viewport
      Object.defineProperty(window, 'innerWidth', {
        writable: true,
        configurable: true,
        value: originalInnerWidth,
      })
    })
  })

  describe('Error Handling and Recovery', () => {
    it('recovers from validation errors when user fixes issues', async () => {
      const mockOnChange = jest.fn()
      
      // Start with all days closed (error state)
      const allClosed: WeeklyAvailability = {}
      for (let i = 0; i < 7; i++) {
        allClosed[i] = { isOpen: false, openTime: '', closeTime: '' }
      }

      const { rerender } = render(
        <BusinessAvailability
          value={allClosed}
          onChange={mockOnChange}
        />
      )

      // Should show error
      expect(screen.getByText('At least one day must be open for business')).toBeInTheDocument()

      // Open one day to fix the error
      fireEvent.click(screen.getByTestId('toggle-1'))

      // Simulate parent updating state
      const oneOpen = {
        ...allClosed,
        1: { isOpen: true, openTime: '09:00', closeTime: '17:00' }
      }

      rerender(
        <BusinessAvailability
          value={oneOpen}
          onChange={mockOnChange}
        />
      )

      // Error should be gone
      expect(screen.queryByText('At least one day must be open for business')).not.toBeInTheDocument()
      
      // Should show success summary
      expect(screen.getByText(/Your business will be open 1 day per week/)).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('provides proper ARIA labels and structure', () => {
      const mockOnChange = jest.fn()
      const availability = createDefaultWeeklyAvailability()

      render(
        <BusinessAvailability
          value={availability}
          onChange={mockOnChange}
        />
      )

      // Check for proper heading structure
      expect(screen.getByText('Business Hours')).toBeInTheDocument()
      
      // Check that all day names are present and accessible
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      dayNames.forEach((dayName, index) => {
        expect(screen.getByTestId(`day-name-${index}`)).toHaveTextContent(dayName)
      })
    })
  })
})

describe('Validation Utility Integration', () => {
  it('validates complex availability scenarios correctly', () => {
    // Test various real-world scenarios
    const scenarios = [
      {
        name: 'Standard business hours',
        availability: createDefaultWeeklyAvailability(),
        shouldBeValid: true
      },
      {
        name: '24/7 business',
        availability: {
          0: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          1: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          2: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          3: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          4: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          5: { isOpen: true, openTime: '00:00', closeTime: '23:59' },
          6: { isOpen: true, openTime: '00:00', closeTime: '23:59' }
        },
        shouldBeValid: true
      },
      {
        name: 'Weekend only business',
        availability: {
          0: { isOpen: true, openTime: '10:00', closeTime: '18:00' },
          1: { isOpen: false, openTime: '', closeTime: '' },
          2: { isOpen: false, openTime: '', closeTime: '' },
          3: { isOpen: false, openTime: '', closeTime: '' },
          4: { isOpen: false, openTime: '', closeTime: '' },
          5: { isOpen: false, openTime: '', closeTime: '' },
          6: { isOpen: true, openTime: '10:00', closeTime: '18:00' }
        },
        shouldBeValid: true
      },
      {
        name: 'All closed (invalid)',
        availability: {
          0: { isOpen: false, openTime: '', closeTime: '' },
          1: { isOpen: false, openTime: '', closeTime: '' },
          2: { isOpen: false, openTime: '', closeTime: '' },
          3: { isOpen: false, openTime: '', closeTime: '' },
          4: { isOpen: false, openTime: '', closeTime: '' },
          5: { isOpen: false, openTime: '', closeTime: '' },
          6: { isOpen: false, openTime: '', closeTime: '' }
        },
        shouldBeValid: false
      }
    ]

    scenarios.forEach(scenario => {
      const result = validateWeeklyAvailability(scenario.availability)
      expect(result.isValid).toBe(scenario.shouldBeValid)
      
      if (scenario.shouldBeValid) {
        expect(result.businessErrors).toHaveLength(0)
      } else {
        expect(result.businessErrors.length).toBeGreaterThan(0)
      }
    })
  })
})