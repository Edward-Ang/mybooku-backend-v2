import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DayAvailabilityRow, DayAvailability, getDayName, createDefaultDayAvailability, validateDayAvailability } from '../availability/day-availability-row'

interface MockTimePickerProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  placeholder?: string
  className?: string
}

// Mock the TimePicker component
jest.mock('@/components/ui/time-picker', () => ({
  TimePicker: ({ value, onChange, disabled, placeholder, className }: MockTimePickerProps) => (
    <select
      data-testid="time-picker"
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      className={className}
      aria-label={placeholder}
    >
      <option value="">Select time</option>
      <option value="09:00">9:00 AM</option>
      <option value="10:00">10:00 AM</option>
      <option value="17:00">5:00 PM</option>
      <option value="18:00">6:00 PM</option>
    </select>
  ),
  compareTimes: (time1: string, time2: string) => {
    const [h1, m1] = time1.split(':').map(Number)
    const [h2, m2] = time2.split(':').map(Number)
    const minutes1 = h1 * 60 + m1
    const minutes2 = h2 * 60 + m2
    return minutes1 < minutes2 ? -1 : minutes1 > minutes2 ? 1 : 0
  }
}))

describe('DayAvailabilityRow', () => {
  const mockOnChange = jest.fn()
  
  const defaultProps = {
    day: 1,
    dayName: 'Monday',
    availability: {
      isOpen: true,
      openTime: '09:00',
      closeTime: '17:00'
    } as DayAvailability,
    onChange: mockOnChange
  }

  beforeEach(() => {
    mockOnChange.mockClear()
  })

  describe('Basic Rendering', () => {
    it('renders day name correctly', () => {
      render(<DayAvailabilityRow {...defaultProps} />)
      expect(screen.getByText('Monday')).toBeInTheDocument()
    })

    it('shows Open button when day is open', () => {
      render(<DayAvailabilityRow {...defaultProps} />)
      expect(screen.getByRole('button', { name: /toggle monday closed/i })).toHaveTextContent('Open')
    })

    it('shows Closed button when day is closed', () => {
      const closedAvailability = { isOpen: false, openTime: '', closeTime: '' }
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={closedAvailability}
        />
      )
      expect(screen.getByRole('button', { name: /toggle monday open/i })).toHaveTextContent('Closed')
    })

    it('shows time pickers when day is open', () => {
      render(<DayAvailabilityRow {...defaultProps} />)
      expect(screen.getByText('Opens at')).toBeInTheDocument()
      expect(screen.getByText('Closes at')).toBeInTheDocument()
      expect(screen.getAllByTestId('time-picker')).toHaveLength(2)
    })

    it('hides time pickers when day is closed', () => {
      const closedAvailability = { isOpen: false, openTime: '', closeTime: '' }
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={closedAvailability}
        />
      )
      expect(screen.queryByText('Opens at')).not.toBeInTheDocument()
      expect(screen.queryByText('Closes at')).not.toBeInTheDocument()
      expect(screen.getByText('Closed on Monday')).toBeInTheDocument()
    })
  })

  describe('Toggle Functionality', () => {
    it('calls onChange when toggling from open to closed', async () => {
      const user = userEvent.setup()
      render(<DayAvailabilityRow {...defaultProps} />)
      
      const toggleButton = screen.getByRole('button', { name: /toggle monday closed/i })
      await user.click(toggleButton)
      
      expect(mockOnChange).toHaveBeenCalledWith({
        isOpen: false,
        openTime: '09:00', // Preserves existing time
        closeTime: '17:00'
      })
    })

    it('calls onChange when toggling from closed to open with default times', async () => {
      const user = userEvent.setup()
      const closedAvailability = { isOpen: false, openTime: '', closeTime: '' }
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={closedAvailability}
        />
      )
      
      const toggleButton = screen.getByRole('button', { name: /toggle monday open/i })
      await user.click(toggleButton)
      
      expect(mockOnChange).toHaveBeenCalledWith({
        isOpen: true,
        openTime: '09:00', // Default open time
        closeTime: '17:00'  // Default close time
      })
    })

    it('preserves existing times when toggling from closed to open', async () => {
      const user = userEvent.setup()
      const closedAvailability = { isOpen: false, openTime: '10:00', closeTime: '18:00' }
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={closedAvailability}
        />
      )
      
      const toggleButton = screen.getByRole('button', { name: /toggle monday open/i })
      await user.click(toggleButton)
      
      expect(mockOnChange).toHaveBeenCalledWith({
        isOpen: true,
        openTime: '10:00', // Preserves existing time
        closeTime: '18:00'  // Preserves existing time
      })
    })
  })

  describe('Time Picker Integration', () => {
    it('calls onChange when open time changes', async () => {
      const user = userEvent.setup()
      render(<DayAvailabilityRow {...defaultProps} />)
      
      const timePickers = screen.getAllByTestId('time-picker')
      const openTimePicker = timePickers[0]
      
      await user.selectOptions(openTimePicker, '10:00')
      
      expect(mockOnChange).toHaveBeenCalledWith({
        isOpen: true,
        openTime: '10:00',
        closeTime: '17:00'
      })
    })

    it('calls onChange when close time changes', async () => {
      const user = userEvent.setup()
      render(<DayAvailabilityRow {...defaultProps} />)
      
      const timePickers = screen.getAllByTestId('time-picker')
      const closeTimePicker = timePickers[1]
      
      await user.selectOptions(closeTimePicker, '18:00')
      
      expect(mockOnChange).toHaveBeenCalledWith({
        isOpen: true,
        openTime: '09:00',
        closeTime: '18:00'
      })
    })
  })

  describe('Validation', () => {
    it('shows validation error when close time is before open time', async () => {
      const invalidAvailability = {
        isOpen: true,
        openTime: '17:00',
        closeTime: '09:00'
      }
      
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={invalidAvailability}
        />
      )
      
      await waitFor(() => {
        expect(screen.getByText('Close time must be after open time')).toBeInTheDocument()
      })
    })

    it('shows validation error when open time is missing', async () => {
      const invalidAvailability = {
        isOpen: true,
        openTime: '',
        closeTime: '17:00'
      }
      
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={invalidAvailability}
        />
      )
      
      await waitFor(() => {
        expect(screen.getByText('Open time is required when day is open')).toBeInTheDocument()
      })
    })

    it('shows validation error when close time is missing', async () => {
      const invalidAvailability = {
        isOpen: true,
        openTime: '09:00',
        closeTime: ''
      }
      
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={invalidAvailability}
        />
      )
      
      await waitFor(() => {
        expect(screen.getByText('Close time is required when day is open')).toBeInTheDocument()
      })
    })

    it('does not show validation errors when day is closed', () => {
      const closedAvailability = {
        isOpen: false,
        openTime: '',
        closeTime: ''
      }
      
      render(
        <DayAvailabilityRow 
          {...defaultProps} 
          availability={closedAvailability}
        />
      )
      
      expect(screen.queryByText(/required/i)).not.toBeInTheDocument()
      expect(screen.queryByText(/must be after/i)).not.toBeInTheDocument()
    })
  })

  describe('Disabled State', () => {
    it('disables toggle button when disabled prop is true', () => {
      render(<DayAvailabilityRow {...defaultProps} disabled />)
      
      const toggleButton = screen.getByRole('button', { name: /toggle monday/i })
      expect(toggleButton).toBeDisabled()
    })

    it('disables time pickers when disabled prop is true', () => {
      render(<DayAvailabilityRow {...defaultProps} disabled />)
      
      const timePickers = screen.getAllByTestId('time-picker')
      timePickers.forEach(picker => {
        expect(picker).toBeDisabled()
      })
    })

    it('does not call onChange when disabled', async () => {
      const user = userEvent.setup()
      render(<DayAvailabilityRow {...defaultProps} disabled />)
      
      const toggleButton = screen.getByRole('button', { name: /toggle monday/i })
      await user.click(toggleButton)
      
      expect(mockOnChange).not.toHaveBeenCalled()
    })
  })

  describe('Responsive Layout', () => {
    it('applies responsive grid classes for time pickers', () => {
      render(<DayAvailabilityRow {...defaultProps} />)
      
      const timePickerContainer = screen.getByText('Opens at').closest('.grid')
      expect(timePickerContainer).toHaveClass('grid-cols-1', 'sm:grid-cols-2')
    })
  })
})

describe('Utility Functions', () => {
  describe('getDayName', () => {
    it('returns correct day names', () => {
      expect(getDayName(0)).toBe('Sunday')
      expect(getDayName(1)).toBe('Monday')
      expect(getDayName(6)).toBe('Saturday')
    })

    it('returns Unknown for invalid day numbers', () => {
      expect(getDayName(7)).toBe('Unknown')
      expect(getDayName(-1)).toBe('Unknown')
    })
  })

  describe('createDefaultDayAvailability', () => {
    it('creates open day availability by default', () => {
      const availability = createDefaultDayAvailability()
      expect(availability).toEqual({
        isOpen: true,
        openTime: '09:00',
        closeTime: '17:00'
      })
    })

    it('creates closed day availability when specified', () => {
      const availability = createDefaultDayAvailability(false)
      expect(availability).toEqual({
        isOpen: false,
        openTime: '',
        closeTime: ''
      })
    })
  })

  describe('validateDayAvailability', () => {
    it('returns no errors for valid open day', () => {
      const availability = {
        isOpen: true,
        openTime: '09:00',
        closeTime: '17:00'
      }
      const errors = validateDayAvailability(availability)
      expect(errors).toHaveLength(0)
    })

    it('returns no errors for closed day', () => {
      const availability = {
        isOpen: false,
        openTime: '',
        closeTime: ''
      }
      const errors = validateDayAvailability(availability)
      expect(errors).toHaveLength(0)
    })

    it('returns error when open time is missing', () => {
      const availability = {
        isOpen: true,
        openTime: '',
        closeTime: '17:00'
      }
      const errors = validateDayAvailability(availability)
      expect(errors).toHaveLength(1)
      expect(errors[0].field).toBe('openTime')
    })

    it('returns error when close time is missing', () => {
      const availability = {
        isOpen: true,
        openTime: '09:00',
        closeTime: ''
      }
      const errors = validateDayAvailability(availability)
      expect(errors).toHaveLength(1)
      expect(errors[0].field).toBe('closeTime')
    })

    it('returns error when close time is before open time', () => {
      const availability = {
        isOpen: true,
        openTime: '17:00',
        closeTime: '09:00'
      }
      const errors = validateDayAvailability(availability)
      expect(errors).toHaveLength(1)
      expect(errors[0].field).toBe('timeRange')
    })
  })
})