"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, DollarSign, CreditCard, Calendar } from "lucide-react";
import { Service, ServicePaymentOption } from "@/lib/api";
import { formatPrice } from "@/lib/price-utils";

interface ServiceListProps {
  services: Service[];
  onServiceSelect: (service: Service) => void;
  selectedServiceId?: string;
  isLoading?: boolean;
}

interface ServiceListItemProps {
  service: Service;
  isSelected: boolean;
  onSelect: (service: Service) => void;
}

function ServiceListItem({ service, isSelected, onSelect }: ServiceListItemProps) {
  const formatDuration = (durationMin: number): string => {
    if (durationMin < 60) {
      return `${durationMin} min`;
    }
    const hours = Math.floor(durationMin / 60);
    const minutes = durationMin % 60;
    return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
  };

  const formatPrice = (price: number | string | null | undefined): string => {
    if (price === null || price === undefined) return "Price on request";

    const numericPrice = Number(price);
    if (isNaN(numericPrice)) return "Invalid price";

    return `$${numericPrice.toFixed(2)}`;
  };

  return (
    <Card
      className={`p-4 cursor-pointer transition-all duration-200 hover:shadow-md ${isSelected
        ? 'ring-2 ring-primary bg-primary/5 border-primary'
        : 'hover:border-primary/50'
        }`}
      onClick={() => onSelect(service)}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3 flex-1">
          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${isSelected
            ? 'bg-primary text-primary-foreground'
            : 'bg-muted text-muted-foreground'
            }`}>
            <Calendar className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-lg text-foreground">
              {service.name}
            </h3>
            {service.description && (
              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                {service.description}
              </p>
            )}
          </div>
        </div>
        {isSelected && (
          <Badge variant="default" className="ml-2">
            Selected
          </Badge>
        )}
      </div>

      {/* Service Details Grid */}
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="flex items-center gap-2 text-muted-foreground">
          <Clock className="h-4 w-4" />
          <span>{formatDuration(service.durationMin)}</span>
        </div>

        <div className="flex items-center gap-2 text-muted-foreground">
          <CreditCard className="h-4 w-4" />
          <span>
            {service.paymentOption === ServicePaymentOption.PREPAID
              ? 'Pay at booking'
              : 'Pay after service'}
          </span>
        </div>

        {service.paymentOption === ServicePaymentOption.PREPAID && service.price !== null && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <DollarSign className="h-4 w-4" />
            <span>{formatPrice(service.price)}</span>
          </div>
        )}
      </div>
    </Card>
  );
}

function ServiceListSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <div className="h-6 bg-muted rounded animate-pulse w-32" />
        <div className="h-6 bg-muted rounded animate-pulse w-20" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Card key={i} className="p-4">
            <div className="flex items-start gap-3 mb-3">
              <div className="h-10 w-10 bg-muted rounded-lg animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-5 bg-muted rounded animate-pulse w-3/4" />
                <div className="h-4 bg-muted rounded animate-pulse w-full" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((j) => (
                <div key={j} className="flex items-center gap-2">
                  <div className="h-4 w-4 bg-muted rounded animate-pulse" />
                  <div className="h-4 bg-muted rounded animate-pulse w-16" />
                </div>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

function ServiceListEmpty() {
  return (
    <div className="text-center py-12">
      <div className="flex justify-center mb-4">
        <div className="h-16 w-16 bg-muted rounded-full flex items-center justify-center">
          <Calendar className="h-8 w-8 text-muted-foreground" />
        </div>
      </div>
      <h3 className="text-lg font-semibold text-foreground mb-2">
        No Active Services
      </h3>
      <p className="text-muted-foreground max-w-md mx-auto">
        There are no active services available for booking.
        Please activate services in the Services page to start scheduling appointments.
      </p>
    </div>
  );
}

export function ServiceList({
  services,
  onServiceSelect,
  selectedServiceId,
  isLoading = false
}: ServiceListProps) {
  if (isLoading) {
    return <ServiceListSkeleton />;
  }

  if (services.length === 0) {
    return <ServiceListEmpty />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Active Services</h2>
        <Badge variant="secondary">
          {services.length} {services.length === 1 ? 'service' : 'services'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {services.map((service) => (
          <ServiceListItem
            key={service.id}
            service={service}
            isSelected={service.id === selectedServiceId}
            onSelect={onServiceSelect}
          />
        ))}
      </div>
    </div>
  );
}