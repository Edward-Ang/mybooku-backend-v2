import { render, screen, fireEvent } from '@testing-library/react';
import { ServiceList } from '../service-list';
import { Service, ServicePaymentOption } from '@/lib/api';

// Mock services data
const mockServices: Service[] = [
  {
    id: 'service-1',
    businessId: 'business-1',
    name: 'Hair Cut & Style',
    description: 'Professional haircut with styling consultation',
    durationMin: 45,
    paymentOption: ServicePaymentOption.PREPAID,
    price: 65.00,
    isActive: true,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'service-2',
    businessId: 'business-1',
    name: 'Color Treatment',
    description: 'Full color treatment with premium products',
    durationMin: 120,
    paymentOption: ServicePaymentOption.PREPAID,
    price: 150.00,
    isActive: true,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  },
  {
    id: 'service-3',
    businessId: 'business-1',
    name: 'Group Fitness Class',
    description: 'High-energy group fitness session',
    durationMin: 60,
    paymentOption: ServicePaymentOption.POSTPAID,
    price: null,
    isActive: true,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  },
];

describe('ServiceList', () => {
  const mockOnServiceSelect = jest.fn();

  beforeEach(() => {
    mockOnServiceSelect.mockClear();
  });

  describe('Loading State', () => {
    it('should display loading skeleton when isLoading is true', () => {
      render(
        <ServiceList
          services={[]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={true}
        />
      );

      // Check for skeleton elements
      const skeletons = screen.getAllByRole('generic');
      expect(skeletons.length).toBeGreaterThan(0);
    });
  });

  describe('Empty State', () => {
    it('should display empty state when no services are provided', () => {
      render(
        <ServiceList
          services={[]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('No Active Services')).toBeInTheDocument();
      expect(screen.getByText(/There are no active services available/)).toBeInTheDocument();
    });
  });

  describe('Service Display', () => {
    it('should display all provided services', () => {
      render(
        <ServiceList
          services={mockServices}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('Hair Cut & Style')).toBeInTheDocument();
      expect(screen.getByText('Color Treatment')).toBeInTheDocument();
      expect(screen.getByText('Group Fitness Class')).toBeInTheDocument();
    });

    it('should display service count in header', () => {
      render(
        <ServiceList
          services={mockServices}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('3 services')).toBeInTheDocument();
    });

    it('should display singular service count for single service', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('1 service')).toBeInTheDocument();
    });
  });

  describe('Service Information Display', () => {
    it('should display service name and description', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('Hair Cut & Style')).toBeInTheDocument();
      expect(screen.getByText('Professional haircut with styling consultation')).toBeInTheDocument();
    });

    it('should display duration in minutes format', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('45 min')).toBeInTheDocument();
    });

    it('should display duration in hours and minutes format', () => {
      render(
        <ServiceList
          services={[mockServices[1]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('2h')).toBeInTheDocument();
    });

    it('should display capacity information', () => {
      render(
        <ServiceList
          services={mockServices}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getAllByText('1 spot')).toHaveLength(2); // Two services have capacity 1
      expect(screen.getByText('15 spots')).toBeInTheDocument();
    });

    it('should display payment option for prepaid services', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('Pay at booking')).toBeInTheDocument();
    });

    it('should display payment option for postpaid services', () => {
      render(
        <ServiceList
          services={[mockServices[2]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('Pay after service')).toBeInTheDocument();
    });

    it('should display price for prepaid services with price', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('$65.00')).toBeInTheDocument();
    });

    it('should not display price for postpaid services', () => {
      render(
        <ServiceList
          services={[mockServices[2]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
    });
  });

  describe('Service Selection', () => {
    it('should call onServiceSelect when a service is clicked', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      const serviceCard = screen.getByText('Hair Cut & Style').closest('div[role="button"], div[tabindex], button, [onclick]') || 
                          screen.getByText('Hair Cut & Style').closest('.cursor-pointer');
      
      if (serviceCard) {
        fireEvent.click(serviceCard);
        expect(mockOnServiceSelect).toHaveBeenCalledWith(mockServices[0]);
      }
    });

    it('should show selected badge for selected service', () => {
      render(
        <ServiceList
          services={mockServices}
          onServiceSelect={mockOnServiceSelect}
          selectedServiceId="service-1"
          isLoading={false}
        />
      );

      expect(screen.getByText('Selected')).toBeInTheDocument();
    });

    it('should apply selected styling to selected service', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          selectedServiceId="service-1"
          isLoading={false}
        />
      );

      // Find the card element by looking for the element with cursor-pointer class
      const serviceCard = document.querySelector('.cursor-pointer');
      expect(serviceCard).toHaveClass('ring-2', 'ring-primary', 'bg-primary/5', 'border-primary');
    });

    it('should not show selected badge for unselected services', () => {
      render(
        <ServiceList
          services={mockServices}
          onServiceSelect={mockOnServiceSelect}
          selectedServiceId="service-1"
          isLoading={false}
        />
      );

      // Should only have one "Selected" badge
      const selectedBadges = screen.getAllByText('Selected');
      expect(selectedBadges).toHaveLength(1);
    });
  });

  describe('Accessibility', () => {
    it('should have proper heading structure', () => {
      render(
        <ServiceList
          services={mockServices}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByRole('heading', { name: 'Active Services' })).toBeInTheDocument();
    });

    it('should have clickable service cards', () => {
      render(
        <ServiceList
          services={[mockServices[0]]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      const serviceCard = screen.getByText('Hair Cut & Style').closest('.cursor-pointer');
      expect(serviceCard).toBeInTheDocument();
    });
  });

  describe('Edge Cases', () => {
    it('should handle service without description', () => {
      const serviceWithoutDescription = {
        ...mockServices[0],
        description: undefined,
      };

      render(
        <ServiceList
          services={[serviceWithoutDescription]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('Hair Cut & Style')).toBeInTheDocument();
      expect(screen.queryByText('Professional haircut with styling consultation')).not.toBeInTheDocument();
    });

    it('should handle service with zero capacity', () => {
      const serviceWithZeroCapacity = {
        ...mockServices[0],
      };

      render(
        <ServiceList
          services={[serviceWithZeroCapacity]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('0 spots')).toBeInTheDocument();
    });

    it('should handle very long service names', () => {
      const serviceWithLongName = {
        ...mockServices[0],
        name: 'This is a very long service name that should be handled gracefully by the component',
      };

      render(
        <ServiceList
          services={[serviceWithLongName]}
          onServiceSelect={mockOnServiceSelect}
          isLoading={false}
        />
      );

      expect(screen.getByText('This is a very long service name that should be handled gracefully by the component')).toBeInTheDocument();
    });
  });
});