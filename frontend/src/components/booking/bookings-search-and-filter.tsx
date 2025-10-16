"use client";

import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Search, X, Filter } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";

// Booking status enum matching backend
export enum BookingStatus {
  APPROVED = 'approved',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
}

export type StatusFilterValue = BookingStatus | 'all';

interface BookingsSearchAndFilterProps {
  searchTerm: string;
  statusFilter: StatusFilterValue;
  onSearchChange: (searchTerm: string) => void;
  onStatusChange: (status: StatusFilterValue) => void;
  onClearFilters?: () => void;
  loading?: boolean;
  resultsCount?: { total: number; filtered: number };
  className?: string;
}

// Status display configuration
const STATUS_CONFIG = {
  all: { label: 'All Statuses', color: 'text-muted-foreground' },
  [BookingStatus.APPROVED]: { label: 'Approved', color: 'text-green-600' },
  [BookingStatus.CANCELLED]: { label: 'Cancelled', color: 'text-gray-600' },
  [BookingStatus.COMPLETED]: { label: 'Completed', color: 'text-blue-600' },
} as const;

export function BookingsSearchAndFilter({
  searchTerm,
  statusFilter,
  onSearchChange,
  onStatusChange,
  onClearFilters,
  loading = false,
  resultsCount,
  className = ""
}: BookingsSearchAndFilterProps) {
  const [localSearchTerm, setLocalSearchTerm] = useState(searchTerm);
  
  // Debounce search input to prevent excessive API calls (300ms)
  const debouncedSearchTerm = useDebounce(localSearchTerm, 300);

  // Update local search term when prop changes
  useEffect(() => {
    setLocalSearchTerm(searchTerm);
  }, [searchTerm]);

  // Call onSearchChange when debounced value changes
  useEffect(() => {
    if (debouncedSearchTerm !== searchTerm) {
      onSearchChange(debouncedSearchTerm);
    }
  }, [debouncedSearchTerm, searchTerm, onSearchChange]);

  const handleSearchInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setLocalSearchTerm(e.target.value);
  }, []);

  const handleStatusChange = useCallback((status: StatusFilterValue) => {
    onStatusChange(status);
  }, [onStatusChange]);

  const handleClearFilters = useCallback(() => {
    setLocalSearchTerm('');
    onSearchChange('');
    onStatusChange('all');
    onClearFilters?.();
  }, [onSearchChange, onStatusChange, onClearFilters]);

  // Check if any filters are active
  const hasActiveFilters = searchTerm.trim() !== '' || statusFilter !== 'all';

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Search and Filter Controls - Horizontal layout on desktop, stacked on mobile */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search Input - Takes majority of horizontal space */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-foreground/60 dark:text-muted-foreground z-10 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search by customer name, email, phone, or booking number..."
            value={localSearchTerm}
            onChange={handleSearchInputChange}
            disabled={loading}
            className="pl-10"
          />
        </div>

        {/* Status Filter Dropdown - Aligned to the right */}
        <div className="sm:w-48">
          <Select 
            value={statusFilter} 
            onValueChange={handleStatusChange}
            disabled={loading}
          >
            <SelectTrigger className={loading ? 'opacity-50' : ''}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(STATUS_CONFIG).map(([status, config]) => (
                <SelectItem key={status} value={status}>
                  <span className={config.color}>
                    {config.label}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Clear Filters Button */}
        {hasActiveFilters && !loading && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClearFilters}
            className="flex items-center gap-2 whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            Clear filters
          </Button>
        )}
      </div>

      {/* Results Count and Active Filter Indicators */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        {/* Results Count */}
        {resultsCount && (
          <div className="text-sm text-muted-foreground">
            {resultsCount.filtered === resultsCount.total ? (
              `Showing ${resultsCount.total} booking${resultsCount.total !== 1 ? 's' : ''}`
            ) : (
              `Showing ${resultsCount.filtered} of ${resultsCount.total} booking${resultsCount.total !== 1 ? 's' : ''}`
            )}
          </div>
        )}

        {/* Active Filter Indicators */}
        {hasActiveFilters && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Filter className="h-4 w-4" />
            <span>Filters active</span>
            {searchTerm.trim() && (
              <span className="bg-muted px-2 py-1 rounded text-xs">
                Search: &quot;{searchTerm.trim()}&quot;
              </span>
            )}
            {statusFilter !== 'all' && (
              <span className={`px-2 py-1 rounded text-xs ${STATUS_CONFIG[statusFilter].color} bg-muted`}>
                {STATUS_CONFIG[statusFilter].label}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Loading State */}
      {loading && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <div className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
          <span>Applying filters...</span>
        </div>
      )}
    </div>
  );
}