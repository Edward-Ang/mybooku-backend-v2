"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Calendar, X } from "lucide-react";
import { useDebounce } from "@/hooks/use-debounce";

export interface DateRange {
  start?: Date;
  end?: Date;
}

export type DateRangeFilterType = 'future' | 'past';

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (dateRange: DateRange) => void;
  type: DateRangeFilterType;
  className?: string;
  debounceMs?: number;
}

const FUTURE_PRESET_RANGES = {
  'next7': { label: 'Next 7 days', days: 7 },
  'next14': { label: 'Next 14 days', days: 14 },
  'next30': { label: 'Next 30 days', days: 30 },
  'custom': { label: 'Custom date range', days: null },
} as const;

const PAST_PRESET_RANGES = {
  'last7': { label: 'Last 7 days', days: 7 },
  'last14': { label: 'Last 14 days', days: 14 },
  'last30': { label: 'Last 30 days', days: 30 },
  'custom': { label: 'Custom date range', days: null },
} as const;

type FuturePresetKey = keyof typeof FUTURE_PRESET_RANGES;
type PastPresetKey = keyof typeof PAST_PRESET_RANGES;
type PresetKey = FuturePresetKey | PastPresetKey;

export function DateRangeFilter({ value, onChange, type, className = "", debounceMs = 500 }: DateRangeFilterProps) {
  const presetRanges = type === 'future' ? FUTURE_PRESET_RANGES : PAST_PRESET_RANGES;
  const defaultPreset = type === 'future' ? 'next7' : 'last7';
  
  const [selectedPreset, setSelectedPreset] = useState<PresetKey>(() => {
    if (!value.start && !value.end) {
      return defaultPreset;
    }
    return 'custom';
  });
  
  // Separate state for the input values to avoid conflicts
  const [startDateInput, setStartDateInput] = useState<string>(() => 
    value.start ? formatDateForInput(value.start) : ''
  );
  const [endDateInput, setEndDateInput] = useState<string>(() => 
    value.end ? formatDateForInput(value.end) : ''
  );
  
  const [localDateRange, setLocalDateRange] = useState<DateRange>(value);
  const [userSelectedCustom, setUserSelectedCustom] = useState<boolean>(false);
  const [isUpdatingFromProps, setIsUpdatingFromProps] = useState(false);

  const debouncedDateRange = useDebounce(localDateRange, debounceMs);

  // Format date for input (YYYY-MM-DD)
  function formatDateForInput(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  // Parse date from input string
  function parseDateFromInput(dateString: string): Date | undefined {
    if (!dateString) return undefined;
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? undefined : date;
  }

  // Handle preset selection
  const handlePresetChange = useCallback((preset: PresetKey) => {
    setSelectedPreset(preset);
    setUserSelectedCustom(preset === 'custom');
    
    if (preset === 'custom') {
      // When switching to custom, keep current input values
      return;
    }

    const presetConfig = presetRanges[preset as keyof typeof presetRanges];
    if (presetConfig && presetConfig.days) {
      const today = new Date();
      let startDate: Date;
      let endDate: Date;
      
      if (type === 'future') {
        startDate = new Date(today);
        endDate = new Date(today);
        endDate.setDate(today.getDate() + presetConfig.days);
      } else {
        startDate = new Date(today);
        startDate.setDate(today.getDate() - presetConfig.days);
        endDate = new Date(today);
      }
      
      const newRange = { start: startDate, end: endDate };
      
      // Update input values for display
      setStartDateInput(formatDateForInput(startDate));
      setEndDateInput(formatDateForInput(endDate));
      
      setLocalDateRange(newRange);
      onChange(newRange);
    }
  }, [presetRanges, type, onChange]);

  // Effect to apply default preset when component mounts with no value
  useEffect(() => {
    if (!value.start && !value.end && selectedPreset === defaultPreset) {
      handlePresetChange(defaultPreset);
    }
  }, []);

  // Update local state when value prop changes (but not when we're the source of the change)
  useEffect(() => {
    console.log('Props sync effect:', { 
      isUpdatingFromProps, 
      valueStart: value.start, 
      valueEnd: value.end,
      startDateInput,
      endDateInput,
      userSelectedCustom,
      selectedPreset
    });
    
    // Don't sync if we're updating from props or if user is actively editing custom dates
    if (isUpdatingFromProps || (userSelectedCustom && selectedPreset === 'custom')) {
      console.log('Skipping props sync - user is editing or we are updating');
      return;
    }
    
    const newStartDate = value.start ? formatDateForInput(value.start) : '';
    const newEndDate = value.end ? formatDateForInput(value.end) : '';
    
    console.log('Calculated new dates:', { newStartDate, newEndDate });
    
    // Only update if the prop values are actually different from our current input values
    const startChanged = newStartDate !== startDateInput;
    const endChanged = newEndDate !== endDateInput;
    
    console.log('Changes detected:', { startChanged, endChanged });
    
    if (startChanged || endChanged) {
      console.log('Updating input values');
      setStartDateInput(newStartDate);
      setEndDateInput(newEndDate);
      setLocalDateRange(value);
    }

    // Auto-detect preset only if user hasn't manually selected custom
    if (!userSelectedCustom) {
      if (!value.start && !value.end) {
        if (selectedPreset !== defaultPreset) {
          setSelectedPreset(defaultPreset);
        }
      } else {
        // Check if current range matches any preset
        const detectedPreset = detectPreset(value);
        if (selectedPreset !== detectedPreset) {
          setSelectedPreset(detectedPreset);
        }
      }
    }
  }, [value.start, value.end, startDateInput, endDateInput, selectedPreset, defaultPreset, type, userSelectedCustom, isUpdatingFromProps]);

  // Helper function to detect which preset matches the current date range
  function detectPreset(dateRange: DateRange): PresetKey {
    if (!dateRange.start || !dateRange.end) return 'custom';
    
    const today = new Date();
    const startStr = formatDateForInput(dateRange.start);
    const endStr = formatDateForInput(dateRange.end);
    const todayStr = formatDateForInput(today);
    
    if (type === 'future') {
      const ranges = [
        { key: 'next7' as const, days: 7 },
        { key: 'next14' as const, days: 14 },
        { key: 'next30' as const, days: 30 },
      ];
      
      for (const range of ranges) {
        const futureDate = new Date(today);
        futureDate.setDate(today.getDate() + range.days);
        
        if (startStr === todayStr && endStr === formatDateForInput(futureDate)) {
          return range.key;
        }
      }
    } else {
      const ranges = [
        { key: 'last7' as const, days: 7 },
        { key: 'last14' as const, days: 14 },
        { key: 'last30' as const, days: 30 },
      ];
      
      for (const range of ranges) {
        const pastDate = new Date(today);
        pastDate.setDate(today.getDate() - range.days);
        
        if (startStr === formatDateForInput(pastDate) && endStr === todayStr) {
          return range.key;
        }
      }
    }
    
    return 'custom';
  }

  // Effect to call onChange when debounced value changes (only for custom range)
  useEffect(() => {
    console.log('Debounced effect:', {
      selectedPreset,
      debouncedDateRange,
      currentValue: value
    });
    
    if (selectedPreset === 'custom') {
      const startTime = debouncedDateRange.start?.getTime();
      const endTime = debouncedDateRange.end?.getTime();
      const valueStartTime = value.start?.getTime();
      const valueEndTime = value.end?.getTime();
      
      console.log('Time comparison:', {
        startTime,
        endTime,
        valueStartTime,
        valueEndTime
      });
      
      const isDifferent = startTime !== valueStartTime || endTime !== valueEndTime;
      
      console.log('Is different?', isDifferent);
      
      if (isDifferent) {
        console.log('Calling onChange with:', debouncedDateRange);
        setIsUpdatingFromProps(true);
        onChange(debouncedDateRange);
        // Reset the flag after the parent has had time to update
        setTimeout(() => {
          console.log('Resetting isUpdatingFromProps flag');
          setIsUpdatingFromProps(false);
          // Also reset the userSelectedCustom flag to allow preset detection to work again
          // after the parent has updated and the values have stabilized
          setTimeout(() => {
            setUserSelectedCustom(false);
          }, 100);
        }, 200);
      }
    }
  }, [debouncedDateRange, selectedPreset, onChange, value.start, value.end]);

  // Handle manual date input changes
  const handleStartDateChange = useCallback((dateString: string) => {
    console.log('Start date changed:', dateString);
    setStartDateInput(dateString);
    
    const start = parseDateFromInput(dateString);
    const end = parseDateFromInput(endDateInput);
    
    console.log('Parsed dates:', { start, end });
    
    const newRange = { start, end };
    setLocalDateRange(newRange);
    
    if (selectedPreset !== 'custom') {
      setSelectedPreset('custom');
    }
    setUserSelectedCustom(true);
  }, [endDateInput, selectedPreset]);

  const handleEndDateChange = useCallback((dateString: string) => {
    console.log('End date changed:', dateString);
    setEndDateInput(dateString);
    
    const start = parseDateFromInput(startDateInput);
    const end = parseDateFromInput(dateString);
    
    console.log('Parsed dates:', { start, end });
    
    const newRange = { start, end };
    setLocalDateRange(newRange);
    
    if (selectedPreset !== 'custom') {
      setSelectedPreset('custom');
    }
    setUserSelectedCustom(true);
  }, [startDateInput, selectedPreset]);

  // Clear all filters
  const handleClear = useCallback(() => {
    setStartDateInput('');
    setEndDateInput('');
    setSelectedPreset(defaultPreset);
    setUserSelectedCustom(false);
    const emptyRange = {};
    setLocalDateRange(emptyRange);
    onChange(emptyRange);
  }, [onChange, defaultPreset]);

  const hasActiveFilter = value.start || value.end;

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="flex items-center gap-4">
        <Label htmlFor="preset-select" className="text-sm font-medium whitespace-nowrap">
          Date Range:
        </Label>
        <Select value={selectedPreset} onValueChange={handlePresetChange}>
          <SelectTrigger id="preset-select" className="w-[180px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(presetRanges).map(([key, config]) => (
              <SelectItem key={key} value={key}>
                {config.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        
        {hasActiveFilter && (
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

      {selectedPreset === 'custom' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="start-date" className="text-sm font-medium">
              Start Date
            </Label>
            <div className="relative">
              <Input
                id="start-date"
                type="date"
                value={startDateInput}
                onChange={(e) => handleStartDateChange(e.target.value)}
                className="pl-10"
              />
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="end-date" className="text-sm font-medium">
              End Date
            </Label>
            <div className="relative">
              <Input
                id="end-date"
                type="date"
                value={endDateInput}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className="pl-10"
                min={startDateInput || undefined}
              />
              <Calendar className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
            </div>
          </div>
        </div>
      )}

      {hasActiveFilter && selectedPreset !== 'custom' && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          <span>
            Showing {presetRanges[selectedPreset as keyof typeof presetRanges]?.label}
            {value.start && value.end && (
              <span className="ml-1">
                ({formatDateForInput(value.start)} to {formatDateForInput(value.end)})
              </span>
            )}
          </span>
        </div>
      )}
      
      {selectedPreset === 'custom' && hasActiveFilter && (
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          <span>
            Custom range
            {value.start && value.end && (
              <span className="ml-1">
                ({formatDateForInput(value.start)} to {formatDateForInput(value.end)})
              </span>
            )}
          </span>
        </div>
      )}
    </div>
  );
}