/**
 * @jest-environment jsdom
 */

import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import '@testing-library/jest-dom'
import DashboardBusinessesPage from '../../app/dashboard/businesses/page'

// Mock the API functions
jest.mock('@/lib/api', () => ({
  getBusinesses: jest.fn(),
  getInactiveBusinesses: jest.fn(),
  getBusinessWithAvailability: jest.fn(),
  deleteBusiness: jest.fn(),
  archiveBusiness: jest.fn(),
  restoreBusiness: jest.fn(),
}))

// Mock the business context
jest.mock('@/contexts/business-context', () => ({
  useBusinessContext: () => ({
    selectBusiness: jest.fn(),
  }),
}))

// Mock the router
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}))

// Mock the toast
jest.mock('sonner', () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}))

// Mock the countries utility
jest.mock('@/lib/countries', () => ({
  getCountryByCode: () => ({
    name: 'United States',
    flag: '🇺🇸',
  }),
}))

const mockBusiness = {
  id: '1',
  name: 'Test Business',
  slug: 'test-business',
  description: 'A test business',
  phone: '+1234567890',
  email: 'test@business.com',
  address: '123 Test St',
  country: 'US',
  currency: 'USD',
  timeZone: 'America/New_York',
  createdAt: '2024-01-01T00:00:00Z',
  updatedAt: '2024-01-01T00:00:00Z',
  availability: [
    {
      dayOfWeek: 1, // Monday
      isClosed: false,
      openTime: '09:00',
      closeTime: '17:00',
    },
    {
      dayOfWeek: 2, // Tuesday
      isClosed: false,
      openTime: '09:00',
      closeTime: '17:00',
    },
    {
      dayOfWeek: 3, // Wednesday
      isClosed: false,
      openTime: '09:00',
      closeTime: '17:00',
    },
    {
      dayOfWeek: 4, // Thursday
      isClosed: false,
      openTime: '09:00',
      closeTime: '17:00',
    },
    {
      dayOfWeek: 5, // Friday
      isClosed: false,
      openTime: '09:00',
      closeTime: '17:00',
    },
    {
      dayOfWeek: 0, // Sunday
      isClosed: true,
    },
    {
      dayOfWeek: 6, // Saturday
      isClosed: true,
    },
  ],
}

describe('Enhanced Business Card', () => {
  beforeEach(() => {
    const api = jest.requireMock('@/lib/api')
    
    api.getBusinesses.mockResolvedValue([mockBusiness])
    api.getInactiveBusinesses.mockResolvedValue([])
    api.getBusinessWithAvailability.mockResolvedValue(mockBusiness)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('displays operating hours instead of static stats', async () => {
    render(<DashboardBusinessesPage />)

    // Wait for the business card to load
    await waitFor(() => {
      expect(screen.getByText('Test Business')).toBeInTheDocument()
    })

    // Check that operating hours are displayed
    await waitFor(() => {
      // The OperatingHoursDisplay component should be rendered
      expect(screen.getByText(/Open|Closed/)).toBeInTheDocument()
    })

    // Check that static stats are replaced with generic labels
    expect(screen.getByText('Customers')).toBeInTheDocument()
    expect(screen.getByText('Bookings')).toBeInTheDocument()
    
    // Should not have the old static numbers
    expect(screen.queryByText('24 customers')).not.toBeInTheDocument()
    expect(screen.queryByText('12 bookings')).not.toBeInTheDocument()
  })

  it('handles businesses without availability data gracefully', async () => {
    const businessWithoutAvailability = { ...mockBusiness }
    delete businessWithoutAvailability.availability

    const api = jest.requireMock('@/lib/api')
    api.getBusinesses.mockResolvedValue([businessWithoutAvailability])
    api.getBusinessWithAvailability.mockResolvedValue(businessWithoutAvailability)

    render(<DashboardBusinessesPage />)

    // Wait for the business card to load
    await waitFor(() => {
      expect(screen.getByText('Test Business')).toBeInTheDocument()
    })

    // Should still render the card without operating hours
    expect(screen.getByText('Customers')).toBeInTheDocument()
    expect(screen.getByText('Bookings')).toBeInTheDocument()
  })

  it('displays business information correctly', async () => {
    render(<DashboardBusinessesPage />)

    await waitFor(() => {
      expect(screen.getByText('Test Business')).toBeInTheDocument()
      expect(screen.getByText('A test business')).toBeInTheDocument()
      expect(screen.getByText('📍 123 Test St')).toBeInTheDocument()
      expect(screen.getByText('📞 +1234567890')).toBeInTheDocument()
      expect(screen.getByText('✉️ test@business.com')).toBeInTheDocument()
    })
  })

  it('maintains responsive design', async () => {
    render(<DashboardBusinessesPage />)

    await waitFor(() => {
      expect(screen.getByText('Test Business')).toBeInTheDocument()
    })

    // Check that the grid classes are present for responsive design
    const businessGrid = screen.getByText('Test Business').closest('.grid')
    expect(businessGrid).toHaveClass('grid-cols-1', 'md:grid-cols-2', 'lg:grid-cols-3')
  })
})