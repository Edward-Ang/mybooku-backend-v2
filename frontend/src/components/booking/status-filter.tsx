"use client";

import { useState, useEffect } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { X, Filter } from "lucide-react";

// Booking status enum matching backend
export enum BookingStatus {
  APPROVED = 'approved',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
}

export type StatusFilterValue = BookingStatus | 'all';

interface StatusFilterProps {
  value: StatusFilterValue;
  onChange: (status: StatusFilterValue) => void;
  loading?: boolean;
  error?: string | null;
  className?: string;
}

// Status display configuration
const STATUS_CONFIG = {
  all: { label: 'All Statuses', color: 'text-muted-foreground' },
  [BookingStatus.APPROVED]: { label: 'Approved', color: 'text-green-600' },
  [BookingStatus.CANCELLED]: { label: 'Cancelled', color: 'text-gray-600' },
  [BookingStatus.COMPLETED]: { label: 'Completed', color: 'text-blue-600' },
} as const;

export function StatusFilter({ 
  value, 
  onChange, 
  loading = false, 
  error = null, 
  className = "" 
}: StatusFilterProps) {
  const [localValue, setLocalValue] = useState<StatusFilterValue>(value);

  // Update local state when prop changes
  useEffect(() => {
    setLocalValue(value);
  }, [value]);

  // Handle status selection
  const handleStatusChange = (status: StatusFilterValue) => {
    setLocalValue(status);
    onChange(status);
  };

  // Clear filter (reset to "All Statuses")
  const handleClear = () => {
    handleStatusChange('all');
  };

  // Check if filter is active (not "all")
  const hasActiveFilter = value !== 'all';

  return (
    <div className={`space-y-2 ${className}`}>
      {/* Filter Controls */}
      <div className="flex items-center gap-4">
        <Label htmlFor="status-filter" className="text-sm font-medium whitespace-nowrap">
          Status:
        </Label>
        
        <Select 
          value={localValue} 
          onValueChange={handleStatusChange}
          disabled={loading}
        >
          <SelectTrigger 
            id="status-filter" 
            className={`w-[180px] ${loading ? 'opacity-50' : ''}`}
          >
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

        {/* Clear button */}
        {hasActiveFilter && !loading && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleClear}
            className="flex items-center gap-2"
          >
            <X className="h-4 w-4" />
            Clear
          </Button>
        )}
      </div>

      {/* Active filter indicator */}
      {hasActiveFilter && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Filter className="h-4 w-4" />
          <span>
            Showing: <span className={STATUS_CONFIG[value].color}>
              {STATUS_CONFIG[value].label}
            </span> bookings
          </span>
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <div className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full" />
          <span>Applying filter...</span>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="text-sm text-red-600 flex items-center gap-2">
          <span>⚠️ {error}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleStatusChange(value)}
            className="ml-2"
          >
            Retry
          </Button>
        </div>
      )}
    </div>
  );
}