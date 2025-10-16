/**
 * Integration test to verify DayAvailabilityRow works with real dependencies
 */
import React from 'react'
import { render, screen } from '@testing-library/react'
import { DayAvailabilityRow, DayAvailability } from '../day-availability-row'

describe('DayAvailabilityRow Integration', () => {
  const mockOnChange = jest.fn()
  
  const defaultAvailability: DayAvailability = {
    isOpen: true,
    openTime: '09:00',
    closeTime: '17:00'
  }

  beforeEach(() => {
    mockOnChange.mockClear()
  })

  it('renders without crashing with real dependencies', () => {
    expect(() => {
      render(
        <DayAvailabilityRow
          day={1}
          dayName="Monday"
          availability={defaultAvailability}
          onChange={mockOnChange}
        />
      )
    }).not.toThrow()
  })

  it('displays the correct day name', () => {
    render(
      <DayAvailabilityRow
        day={1}
        dayName="Monday"
        availability={defaultAvailability}
        onChange={mockOnChange}
      />
    )
    
    expect(screen.getByText('Monday')).toBeInTheDocument()
  })

  it('shows open state correctly', () => {
    render(
      <DayAvailabilityRow
        day={1}
        dayName="Monday"
        availability={defaultAvailability}
        onChange={mockOnChange}
      />
    )
    
    expect(screen.getByText('Open')).toBeInTheDocument()
    expect(screen.getByText('Opens at')).toBeInTheDocument()
    expect(screen.getByText('Closes at')).toBeInTheDocument()
  })

  it('shows closed state correctly', () => {
    const closedAvailability: DayAvailability = {
      isOpen: false,
      openTime: '',
      closeTime: ''
    }

    render(
      <DayAvailabilityRow
        day={1}
        dayName="Monday"
        availability={closedAvailability}
        onChange={mockOnChange}
      />
    )
    
    expect(screen.getByText('Closed')).toBeInTheDocument()
    expect(screen.getByText('Closed on Monday')).toBeInTheDocument()
    expect(screen.queryByText('Opens at')).not.toBeInTheDocument()
  })

  it('applies responsive classes correctly', () => {
    render(
      <DayAvailabilityRow
        day={1}
        dayName="Monday"
        availability={defaultAvailability}
        onChange={mockOnChange}
      />
    )
    
    // Check that responsive grid classes are applied
    const gridContainer = screen.getByText('Opens at').closest('.grid')
    expect(gridContainer).toHaveClass('grid-cols-1')
    expect(gridContainer).toHaveClass('sm:grid-cols-2')
  })

  it('handles disabled state correctly', () => {
    render(
      <DayAvailabilityRow
        day={1}
        dayName="Monday"
        availability={defaultAvailability}
        onChange={mockOnChange}
        disabled={true}
      />
    )
    
    const toggleButton = screen.getByRole('button')
    expect(toggleButton).toBeDisabled()
  })
})