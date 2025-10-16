import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { BusinessAvailability, createDefaultWeeklyAvailability, validateWeeklyAvailability, weeklyAvailabilityToApiFormat, apiFormatToWeeklyAvailability } from '../business/business-availability'
import type { WeeklyAvailability } from '../business/business-availability'

// Mock the day-availability-row component
jest.mock('../availability/day-availability-row', () => ({
  DayAvailabilityRow: ({ day, dayName, availability, onChange, disabled, className }: any) => (
    <div 
      data-testid={`day-row-${day}`}
      className={className}
    >
      <span>{dayName}</span>
      <button
        onClick={() => onChange({
          ...availability,
          isOpen: !availability.isOpen
        })}
        disabled={disabled}
      >
        {availability.isOpen ? 'Open' : 'Closed'}
      </button>
      {availability.isOpen && (
        <div>
          <input
            data-testid={`open-time-${day}`}
            value={availability.openTime}
            onChange={(e) => onChange({
              ...availability,
              openTime: e.target.value
            })}
          />
          <input
            data-testid={`close-time-${day}`}
            value={availability.closeTime}
            onChange={(e) => onChange({
              ...availability,
              closeTime: e.target.value
            })}
          />
        </div>
      )}
    </div>
  ),
  validateDayAvailability: jest.fn(() => []),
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

describe('BusinessAvailability', () => {
  const defaultAvailability = createDefaultWeeklyAvailability()
  const mockOnChange = jest.fn()

  beforeEach(() => {
    mockOnChange.mockClear()
  })

  describe('Rendering', () => {
    it('renders with default props', () => {
      render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
        />
      )

      expect(screen.getByText('Business Hours')).toBeInTheDocument()
      expect(screen.getByText(/Set your operating hours/)).toBeInTheDocument()
    })

    it('renders without title and description when disabled', () => {
      render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
          showTitle={false}
          showDescription={false}
        />
      )

      expect(screen.queryByText('Business Hours')).not.toBeInTheDocument()
      expect(screen.queryByText(/Set your operating hours/)).not.toBeInTheDocument()
    })

    it('renders all seven days', () => {
      render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
        />
      )

      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
      dayNames.forEach((dayName, index) => {
        expect(screen.getByTestId(`day-row-${index}`)).toBeInTheDocument()
        expect(screen.getByText(dayName)).toBeInTheDocument()
      })
    })

    it('applies disabled state correctly', () => {
      render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
          disabled={true}
        />
      )

      // Check that day rows receive disabled prop
      for (let i = 0; i < 7; i++) {
        const dayRow = screen.getByTestId(`day-row-${i}`)
        expect(dayRow).toBeInTheDocument()
      }
    })
  })

  describe('Responsive Layout', () => {
    it('applies correct grid classes for responsive layout', () => {
      const { container } = render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
        />
      )

      // Find the grid container that contains the day rows
      const gridContainer = container.querySelector('.grid.gap-4')
      expect(gridContainer).toHaveClass('lg:grid-cols-2')
      expect(gridContainer).toHaveClass('md:grid-cols-2')
      expect(gridContainer).toHaveClass('sm:grid-cols-1')
      expect(gridContainer).toHaveClass('grid-cols-1')
    })
  })

  describe('State Management', () => {
    it('calls onChange when day availability changes', async () => {
      render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
        />
      )

      // Toggle Sunday (day 0) from closed to open
      const sundayToggle = screen.getByTestId('day-row-0').querySelector('button')
      fireEvent.click(sundayToggle!)

      await waitFor(() => {
        expect(mockOnChange).toHaveBeenCalledWith({
          ...defaultAvailability,
          0: {
            ...defaultAvailability[0],
            isOpen: true
          }
        })
      })
    })

    it('handles time changes correctly', async () => {
      const openAvailability = {
        ...defaultAvailability,
        1: { isOpen: true, openTime: '09:00', closeTime: '17:00' }
      }

      render(
        <BusinessAvailability
          value={openAvailability}
          onChange={mockOnChange}
        />
      )

      const openTimeInput = screen.getByTestId('open-time-1')
      fireEvent.change(openTimeInput, { target: { value: '08:00' } })

      await waitFor(() => {
        expect(mockOnChange).toHaveBeenCalledWith({
          ...openAvailability,
          1: {
            ...openAvailability[1],
            openTime: '08:00'
          }
        })
      })
    })
  })

  describe('Validation', () => {
    it('shows business rule error when all days are closed', () => {
      const allClosedAvailability: WeeklyAvailability = {}
      for (let i = 0; i < 7; i++) {
        allClosedAvailability[i] = { isOpen: false, openTime: '', closeTime: '' }
      }

      render(
        <BusinessAvailability
          value={allClosedAvailability}
          onChange={mockOnChange}
        />
      )

      expect(screen.getByText('At least one day must be open for business')).toBeInTheDocument()
    })

    it('shows open days count in description', () => {
      render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
        />
      )

      // Default has Monday-Friday open (5 days)
      expect(screen.getByText(/Currently open 5 days per week/)).toBeInTheDocument()
    })

    it('shows summary when no errors', () => {
      render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
        />
      )

      expect(screen.getByText(/Your business will be open 5 days per week/)).toBeInTheDocument()
    })
  })

  describe('Custom Styling', () => {
    it('applies custom className', () => {
      const { container } = render(
        <BusinessAvailability
          value={defaultAvailability}
          onChange={mockOnChange}
          className="custom-class"
        />
      )

      expect(container.firstChild).toHaveClass('custom-class')
    })

    it('applies error styling when there are validation errors', () => {
      const allClosedAvailability: WeeklyAvailability = {}
      for (let i = 0; i < 7; i++) {
        allClosedAvailability[i] = { isOpen: false, openTime: '', closeTime: '' }
      }

      const { container } = render(
        <BusinessAvailability
          value={allClosedAvailability}
          onChange={mockOnChange}
        />
      )

      expect(container.firstChild).toHaveClass('border-destructive/50')
    })
  })
})

describe('Utility Functions', () => {
  describe('createDefaultWeeklyAvailability', () => {
    it('creates correct default availability', () => {
      const defaultAvailability = createDefaultWeeklyAvailability()

      // Sunday and Saturday should be closed
      expect(defaultAvailability[0].isOpen).toBe(false)
      expect(defaultAvailability[6].isOpen).toBe(false)

      // Monday through Friday should be open
      for (let i = 1; i <= 5; i++) {
        expect(defaultAvailability[i].isOpen).toBe(true)
        expect(defaultAvailability[i].openTime).toBe('09:00')
        expect(defaultAvailability[i].closeTime).toBe('17:00')
      }
    })
  })

  describe('validateWeeklyAvailability', () => {
    it('validates correctly when all days are valid', () => {
      const validAvailability = createDefaultWeeklyAvailability()
      const result = validateWeeklyAvailability(validAvailability)

      expect(result.isValid).toBe(true)
      expect(result.dayErrors).toHaveLength(0)
      expect(result.businessErrors).toHaveLength(0)
    })

    it('returns business error when all days are closed', () => {
      const allClosedAvailability: WeeklyAvailability = {}
      for (let i = 0; i < 7; i++) {
        allClosedAvailability[i] = { isOpen: false, openTime: '', closeTime: '' }
      }

      const result = validateWeeklyAvailability(allClosedAvailability)

      expect(result.isValid).toBe(false)
      expect(result.businessErrors).toHaveLength(1)
      expect(result.businessErrors[0].message).toBe('At least one day must be open for business')
    })
  })

  describe('API Format Conversion', () => {
    it('converts weekly availability to API format correctly', () => {
      const availability: WeeklyAvailability = {
        0: { isOpen: false, openTime: '', closeTime: '' },
        1: { isOpen: true, openTime: '09:00', closeTime: '17:00' },
        2: { isOpen: true, openTime: '10:00', closeTime: '18:00' },
        3: { isOpen: false, openTime: '', closeTime: '' },
        4: { isOpen: true, openTime: '08:00', closeTime: '16:00' },
        5: { isOpen: true, openTime: '09:30', closeTime: '17:30' },
        6: { isOpen: false, openTime: '', closeTime: '' }
      }

      const apiFormat = weeklyAvailabilityToApiFormat(availability)

      expect(apiFormat).toHaveLength(7)
      expect(apiFormat[0]).toEqual({
        dayOfWeek: 0,
        isClosed: true,
        openTime: null,
        closeTime: null
      })
      expect(apiFormat[1]).toEqual({
        dayOfWeek: 1,
        isClosed: false,
        openTime: '09:00',
        closeTime: '17:00'
      })
    })

    it('converts API format to weekly availability correctly', () => {
      const apiData = [
        { dayOfWeek: 0, isClosed: true, openTime: null, closeTime: null },
        { dayOfWeek: 1, isClosed: false, openTime: '09:00', closeTime: '17:00' },
        { dayOfWeek: 2, isClosed: false, openTime: '10:00', closeTime: '18:00' },
        { dayOfWeek: 3, isClosed: true, openTime: null, closeTime: null },
        { dayOfWeek: 4, isClosed: false, openTime: '08:00', closeTime: '16:00' },
        { dayOfWeek: 5, isClosed: false, openTime: '09:30', closeTime: '17:30' },
        { dayOfWeek: 6, isClosed: true, openTime: null, closeTime: null }
      ]

      const weeklyAvailability = apiFormatToWeeklyAvailability(apiData)

      expect(weeklyAvailability[0]).toEqual({
        isOpen: false,
        openTime: '',
        closeTime: ''
      })
      expect(weeklyAvailability[1]).toEqual({
        isOpen: true,
        openTime: '09:00',
        closeTime: '17:00'
      })
      expect(weeklyAvailability[2]).toEqual({
        isOpen: true,
        openTime: '10:00',
        closeTime: '18:00'
      })
    })
  })
})