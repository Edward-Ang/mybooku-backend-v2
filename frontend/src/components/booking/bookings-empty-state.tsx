"use client";

import { Button } from "@/components/ui/button";
import { Search, Calendar, X } from "lucide-react";

interface BookingsEmptyStateProps {
  hasFilters: boolean;
  onClearFilters?: () => void;
  searchTerm?: string;
  statusFilter?: string;
  tab: 'today' | 'future' | 'past';
}

export function BookingsEmptyState({
  hasFilters,
  onClearFilters,
  searchTerm,
  statusFilter,
  tab
}: BookingsEmptyStateProps) {
  const getEmptyStateContent = () => {
    if (hasFilters) {
      return {
        icon: Search,
        title: "No bookings found",
        description: "No bookings match your current search and filter criteria.",
        showClearButton: true
      };
    }

    switch (tab) {
      case 'today':
        return {
          icon: Calendar,
          title: "No upcoming bookings today",
          description: "You have no more appointments scheduled for today. Enjoy your free time!",
          showClearButton: false
        };
      case 'future':
        return {
          icon: Calendar,
          title: "No future bookings",
          description: "No appointments scheduled for the selected date range. New bookings will appear here.",
          showClearButton: false
        };
      case 'past':
        return {
          icon: Calendar,
          title: "No past bookings",
          description: "No completed appointments found for the selected date range.",
          showClearButton: false
        };
      default:
        return {
          icon: Calendar,
          title: "No bookings",
          description: "No bookings found.",
          showClearButton: false
        };
    }
  };

  const { icon: Icon, title, description, showClearButton } = getEmptyStateContent();

  return (
    <div className="text-center py-12">
      <Icon className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
      <h2 className="text-xl font-semibold mb-2">{title}</h2>
      <p className="text-muted-foreground mb-6 max-w-md mx-auto">
        {description}
      </p>
      
      {/* Show active filters */}
      {hasFilters && (searchTerm || statusFilter !== 'all') && (
        <div className="mb-6 space-y-2">
          <p className="text-sm text-muted-foreground">Active filters:</p>
          <div className="flex flex-wrap justify-center gap-2">
            {searchTerm && (
              <span className="bg-muted px-3 py-1 rounded-full text-sm">
                Search: &quot;{searchTerm}&quot;
              </span>
            )}
            {statusFilter && statusFilter !== 'all' && (
              <span className="bg-muted px-3 py-1 rounded-full text-sm">
                Status: {statusFilter}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Clear filters button */}
      {showClearButton && onClearFilters && (
        <Button onClick={onClearFilters} variant="outline" className="gap-2">
          <X className="h-4 w-4" />
          Clear filters
        </Button>
      )}
    </div>
  );
}