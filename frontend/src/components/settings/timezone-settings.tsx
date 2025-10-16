"use client";

import React, { useState, useMemo, useEffect } from "react";
import { Clock, Globe, Search, RefreshCw, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useTimeZone } from "@/contexts/timezone-context";
import {
  formatTimeWithZone,
  formatTimeZoneAbbreviation,
  isDSTActive,
  getCurrentTimeInTimeZone,
  type TimeZoneInfo
} from "@/lib/timezone-utils";

export interface TimeZoneSettingsProps {
  /**
   * Current timezone value
   */
  currentTimeZone?: string;
  
  /**
   * Callback when timezone changes
   */
  onTimeZoneChange?: (timeZone: string) => void;
  
  /**
   * Whether to show auto-detection toggle
   * Requirement 6.2: Manual override options
   */
  showAutoDetect?: boolean;
  
  /**
   * Whether to show business timezone comparison
   * Requirement 6.4: Timezone preference management
   */
  showBusinessTimeZone?: boolean;
  
  /**
   * Business timezone for comparison
   */
  businessTimeZone?: string;
  
  /**
   * Additional CSS classes
   */
  className?: string;
  
  /**
   * Compact mode for smaller displays
   */
  compact?: boolean;
}

/**
 * Switch component for auto-detection toggle
 * Simple implementation since we don't have a switch UI component
 */
function Switch({ 
  checked, 
  onCheckedChange, 
  disabled = false,
  className,
  ...props 
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-primary" : "bg-input",
        className
      )}
      {...props}
    >
      <span
        className={cn(
          "pointer-events-none inline-block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform duration-200 ease-in-out",
          checked ? "translate-x-4" : "translate-x-0"
        )}
      />
    </button>
  );
}

/**
 * TimeZone Settings Component
 * 
 * Implements requirements:
 * - 6.1: Searchable list of supported timezones
 * - 6.2: Auto-detection toggle and manual override
 * - 6.3: Timezone preview with current time
 * - 6.4: Timezone offset and DST status display
 */
export function TimeZoneSettings({
  currentTimeZone,
  onTimeZoneChange,
  showAutoDetect = true,
  showBusinessTimeZone = false,
  businessTimeZone,
  className,
  compact = false,
}: TimeZoneSettingsProps) {
  const {
    userTimeZone,
    setUserTimeZone,
    isAutoDetected,
    setAutoDetected,
    supportedTimeZones,
    refreshTimeZone,
    isDSTActive: isDSTActiveForTimeZone,
    isUpdating,
    hasError,
  } = useTimeZone();

  // Use prop timezone or context timezone
  const activeTimeZone = currentTimeZone || userTimeZone;
  
  // Search and filtering state
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every second for live preview
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Filter timezones based on search query
  // Requirement 6.1: Searchable list of supported timezones
  const filteredTimeZones = useMemo(() => {
    if (!searchQuery.trim()) {
      return supportedTimeZones;
    }

    const query = searchQuery.toLowerCase();
    return supportedTimeZones.filter(tz => 
      tz.label.toLowerCase().includes(query) ||
      tz.value.toLowerCase().includes(query) ||
      tz.offset.toLowerCase().includes(query)
    );
  }, [supportedTimeZones, searchQuery]);

  // Get timezone information for display
  const getTimeZoneInfo = (timeZone: string) => {
    const tzInfo = supportedTimeZones.find(tz => tz.value === timeZone);
    const isDST = isDSTActiveForTimeZone(timeZone, currentTime);
    const abbreviation = formatTimeZoneAbbreviation(timeZone, currentTime);
    const formattedTimeResult = formatTimeWithZone(currentTime, timeZone, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });

    return {
      ...tzInfo,
      isDST,
      abbreviation,
      formattedTime: formattedTimeResult.result || currentTime.toLocaleString(),
    };
  };

  const activeTimeZoneInfo = getTimeZoneInfo(activeTimeZone);
  const businessTimeZoneInfo = businessTimeZone ? getTimeZoneInfo(businessTimeZone) : null;

  // Handle timezone change
  const handleTimeZoneChange = (newTimeZone: string) => {
    if (onTimeZoneChange) {
      onTimeZoneChange(newTimeZone);
    } else {
      setUserTimeZone(newTimeZone);
    }
    setIsSearchOpen(false);
    setSearchQuery("");
  };

  // Handle auto-detection toggle
  // Requirement 6.2: Auto-detection toggle and manual override
  const handleAutoDetectChange = (enabled: boolean) => {
    setAutoDetected(enabled);
    if (enabled) {
      refreshTimeZone();
    }
  };

  // Handle refresh timezone
  const handleRefresh = () => {
    refreshTimeZone();
  };

  if (compact) {
    return (
      <div className={cn("space-y-3", className)}>
        {/* Compact timezone selector */}
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-muted-foreground" />
          <Select value={activeTimeZone} onValueChange={handleTimeZoneChange}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select timezone" />
            </SelectTrigger>
            <SelectContent>
              {supportedTimeZones.map((tz) => (
                <SelectItem key={tz.value} value={tz.value}>
                  <div className="flex items-center justify-between w-full">
                    <span className="truncate">{tz.label}</span>
                    <span className="text-xs text-muted-foreground ml-2">{tz.offset}</span>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Current time preview */}
        <div className="flex items-center gap-2 text-sm">
          <Clock className="h-3 w-3 text-muted-foreground" />
          <span className="font-mono">{activeTimeZoneInfo.formattedTime}</span>
          <Badge variant="outline" className="text-xs">
            {activeTimeZoneInfo.abbreviation}
          </Badge>
          {activeTimeZoneInfo.isDST && (
            <Badge variant="secondary" className="text-xs">DST</Badge>
          )}
        </div>
      </div>
    );
  }

  return (
    <Card className={cn("w-full max-w-2xl", className)}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Timezone Settings
        </CardTitle>
        <CardDescription>
          Configure your timezone preferences for accurate time display
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {/* Auto-detection toggle */}
        {showAutoDetect && (
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <Label className="text-sm font-medium">Auto-detect timezone</Label>
              <p className="text-xs text-muted-foreground">
                Automatically detect your timezone based on browser settings
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={isAutoDetected}
                onCheckedChange={handleAutoDetectChange}
                disabled={isUpdating}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={handleRefresh}
                disabled={isUpdating}
                className="h-8 w-8 p-0"
                aria-label="Refresh timezone detection"
              >
                <RefreshCw className={cn("h-3 w-3", isUpdating && "animate-spin")} />
              </Button>
            </div>
          </div>
        )}

        {/* Manual timezone selection */}
        {!isAutoDetected && (
          <div className="space-y-3">
            <Label className="text-sm font-medium">Select timezone</Label>
            
            {/* Search input */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search timezones..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setIsSearchOpen(true)}
                className="pl-9"
              />
            </div>

            {/* Timezone dropdown */}
            <Select value={activeTimeZone} onValueChange={handleTimeZoneChange}>
              <SelectTrigger>
                <SelectValue placeholder="Select a timezone">
                  {activeTimeZoneInfo && (
                    <div className="flex items-center gap-2">
                      <span>{activeTimeZoneInfo.label}</span>
                      <Badge variant="outline" className="text-xs">
                        {activeTimeZoneInfo.offset}
                      </Badge>
                    </div>
                  )}
                </SelectValue>
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {filteredTimeZones.length > 0 ? (
                  filteredTimeZones.map((tz) => (
                    <SelectItem key={tz.value} value={tz.value}>
                      <div className="flex items-center justify-between w-full">
                        <span className="truncate">{tz.label}</span>
                        <div className="flex items-center gap-1 ml-2">
                          <span className="text-xs text-muted-foreground">{tz.offset}</span>
                          {isDSTActiveForTimeZone(tz.value, currentTime) && (
                            <Badge variant="secondary" className="text-xs">DST</Badge>
                          )}
                        </div>
                      </div>
                    </SelectItem>
                  ))
                ) : (
                  <div className="px-2 py-3 text-sm text-muted-foreground text-center">
                    No timezones found matching "{searchQuery}"
                  </div>
                )}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Current timezone preview */}
        {/* Requirement 6.3: Timezone preview showing current time */}
        <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-medium">Current Time</span>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Your timezone:</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-lg">{activeTimeZoneInfo.formattedTime}</span>
                <Badge variant="outline">{activeTimeZoneInfo.abbreviation}</Badge>
              </div>
            </div>
            
            {/* Timezone offset and DST status */}
            {/* Requirement 6.4: Timezone offset and DST status display */}
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Offset: {activeTimeZoneInfo.offset}</span>
              <div className="flex items-center gap-2">
                {activeTimeZoneInfo.isDST ? (
                  <Badge variant="secondary" className="text-xs">
                    <Check className="h-3 w-3 mr-1" />
                    DST Active
                  </Badge>
                ) : (
                  <Badge variant="outline" className="text-xs">
                    <X className="h-3 w-3 mr-1" />
                    Standard Time
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Business timezone comparison */}
        {showBusinessTimeZone && businessTimeZoneInfo && businessTimeZone !== activeTimeZone && (
          <div className="rounded-lg border bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span className="text-sm font-medium text-blue-900 dark:text-blue-100">
                Business Time
              </span>
            </div>
            
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm text-blue-700 dark:text-blue-300">
                  {businessTimeZoneInfo.label}:
                </span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-lg text-blue-900 dark:text-blue-100">
                    {businessTimeZoneInfo.formattedTime}
                  </span>
                  <Badge variant="outline" className="border-blue-200 text-blue-700 dark:border-blue-700 dark:text-blue-300">
                    {businessTimeZoneInfo.abbreviation}
                  </Badge>
                </div>
              </div>
              
              <div className="flex items-center justify-between text-xs text-blue-600 dark:text-blue-400">
                <span>Offset: {businessTimeZoneInfo.offset}</span>
                {businessTimeZoneInfo.isDST && (
                  <Badge variant="secondary" className="text-xs bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                    DST Active
                  </Badge>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Error state */}
        {hasError && (
          <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3">
            <div className="flex items-center gap-2 text-sm text-destructive">
              <X className="h-4 w-4" />
              <span>There was an error with timezone settings. Using fallback timezone.</span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default TimeZoneSettings;