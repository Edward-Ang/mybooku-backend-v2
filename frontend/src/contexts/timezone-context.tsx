"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  detectUserTimeZone,
  formatTimeWithZone,
  formatTimeZoneAbbreviation,
  formatDualTimeZone,
  isValidTimeZone,
  getTimeZonesList,
  isDSTActive,
  preloadTimeZoneCache,
  type TimeZoneInfo
} from "@/lib/timezone-utils";
import { useTimezoneCache } from "@/hooks/use-timezone-cache";

// Storage keys for timezone preferences
const TIMEZONE_STORAGE_KEY = "timezone-preferences";
const TIMEZONE_PREFERENCES_VERSION = "1.0.0";

export interface TimeZonePreferences {
  timeZone: string;
  isAutoDetected: boolean;
  timestamp: number;
}

export interface StoredTimeZonePreferences {
  version: string;
  timeZone: string;
  isAutoDetected: boolean;
  lastUpdated: string;
}

export interface TimeZoneContextValue {
  // Core timezone state
  userTimeZone: string;
  setUserTimeZone: (timeZone: string) => void;
  businessTimeZone?: string;
  setBBusinessTimeZone: (timeZone: string) => void;
  
  // Auto-detection state
  isAutoDetected: boolean;
  setAutoDetected: (auto: boolean) => void;
  
  // Timezone information
  supportedTimeZones: TimeZoneInfo[];
  isValidTimeZone: (timeZone: string) => boolean;
  
  // Formatting methods
  formatTime: (date: Date, options?: Intl.DateTimeFormatOptions) => string;
  formatTimeWithBusinessZone: (date: Date, businessTimeZone?: string) => string;
  formatTimeZoneAbbr: (timeZone?: string, date?: Date) => string;
  
  // Utility methods
  isDSTActive: (timeZone?: string, date?: Date) => boolean;
  refreshTimeZone: () => void;
  
  // State flags
  mounted: boolean;
  isUpdating: boolean;
  hasError: boolean;
}

const TimeZoneContext = createContext<TimeZoneContextValue | undefined>(undefined);

/**
 * TimeZone persistence utility class
 * Handles localStorage operations for timezone preferences
 */
class TimeZonePersistence {
  static saveTimeZonePreferences(preferences: TimeZonePreferences): void {
    if (!this.isStorageAvailable()) {
      console.warn("localStorage is not available, timezone preferences will not persist");
      return;
    }

    try {
      if (!this.validatePreferencesForSaving(preferences)) {
        console.warn("Invalid timezone preferences provided, using defaults");
        preferences = this.getDefaultPreferences();
      }

      const storedPreferences: StoredTimeZonePreferences = {
        version: TIMEZONE_PREFERENCES_VERSION,
        timeZone: preferences.timeZone,
        isAutoDetected: preferences.isAutoDetected,
        lastUpdated: new Date().toISOString(),
      };
      
      const serialized = JSON.stringify(storedPreferences);
      localStorage.setItem(TIMEZONE_STORAGE_KEY, serialized);
    } catch (error) {
      console.warn("Failed to save timezone preferences to localStorage:", error);
      this.handleStorageError(error);
    }
  }

  static loadTimeZonePreferences(): TimeZonePreferences | null {
    if (!this.isStorageAvailable()) {
      return null;
    }

    try {
      const stored = localStorage.getItem(TIMEZONE_STORAGE_KEY);
      if (!stored) {
        return null;
      }

      let parsed: StoredTimeZonePreferences;
      try {
        parsed = JSON.parse(stored);
      } catch (parseError) {
        console.warn("Failed to parse stored timezone preferences, clearing corrupted data:", parseError);
        this.clearTimeZonePreferences();
        return null;
      }
      
      if (!this.validateStoredPreferences(parsed)) {
        console.warn("Invalid timezone preferences found, clearing and falling back to defaults");
        this.clearTimeZonePreferences();
        return null;
      }

      const timestamp = new Date(parsed.lastUpdated).getTime();
      if (isNaN(timestamp)) {
        console.warn("Invalid timestamp in timezone preferences, using current time");
        return {
          timeZone: parsed.timeZone,
          isAutoDetected: parsed.isAutoDetected,
          timestamp: Date.now(),
        };
      }

      return {
        timeZone: parsed.timeZone,
        isAutoDetected: parsed.isAutoDetected,
        timestamp,
      };
    } catch (error) {
      console.warn("Failed to load timezone preferences from localStorage:", error);
      return null;
    }
  }

  static clearTimeZonePreferences(): void {
    try {
      localStorage.removeItem(TIMEZONE_STORAGE_KEY);
    } catch (error) {
      console.warn("Failed to clear timezone preferences from localStorage:", error);
    }
  }

  private static validateStoredPreferences(preferences: unknown): preferences is StoredTimeZonePreferences {
    return (
      preferences !== null &&
      typeof preferences === 'object' &&
      preferences !== undefined &&
      'version' in preferences &&
      typeof (preferences as Record<string, unknown>).version === 'string' &&
      'timeZone' in preferences &&
      typeof (preferences as Record<string, unknown>).timeZone === 'string' &&
      'isAutoDetected' in preferences &&
      typeof (preferences as Record<string, unknown>).isAutoDetected === 'boolean' &&
      'lastUpdated' in preferences &&
      typeof (preferences as Record<string, unknown>).lastUpdated === 'string'
    );
  }

  private static validatePreferencesForSaving(preferences: TimeZonePreferences): boolean {
    return (
      preferences &&
      typeof preferences === 'object' &&
      typeof preferences.timeZone === 'string' &&
      preferences.timeZone.length > 0 &&
      typeof preferences.isAutoDetected === 'boolean' &&
      typeof preferences.timestamp === 'number' &&
      preferences.timestamp > 0
    );
  }

  private static getDefaultPreferences(): TimeZonePreferences {
    const detectionResult = detectUserTimeZone();
    return {
      timeZone: detectionResult.result || 'UTC',
      isAutoDetected: true,
      timestamp: Date.now(),
    };
  }

  static isStorageAvailable(): boolean {
    try {
      const test = "__timezone_storage_test__";
      localStorage.setItem(test, test);
      localStorage.removeItem(test);
      return true;
    } catch {
      return false;
    }
  }

  private static handleStorageError(error: unknown): void {
    if (error instanceof DOMException) {
      switch (error.name) {
        case 'QuotaExceededError':
          console.warn("localStorage quota exceeded. Consider clearing old data.");
          break;
        case 'SecurityError':
          console.warn("localStorage access denied due to security settings.");
          break;
        default:
          console.warn("localStorage error:", error.message);
      }
    } else {
      console.warn("Unknown storage error:", error);
    }
  }
}

export function TimeZoneProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [hasError, setHasError] = useState(false);
  
  // Core timezone state
  const [userTimeZone, setUserTimeZoneState] = useState<string>('UTC');
  const [businessTimeZone, setBusinessTimeZoneState] = useState<string | undefined>();
  const [isAutoDetected, setIsAutoDetectedState] = useState<boolean>(true);
  
  // Cached timezone information
  const [supportedTimeZones, setSupportedTimeZones] = useState<TimeZoneInfo[]>([]);

  // Initialize timezone preferences on mount
  useEffect(() => {
    try {
      setMounted(true);
      
      // Preload timezone cache for better performance
      preloadTimeZoneCache();
      
      // Load supported timezones
      const timeZones = getTimeZonesList();
      setSupportedTimeZones(timeZones);
      
      // Load saved preferences or detect timezone
      const savedPreferences = TimeZonePersistence.loadTimeZonePreferences();
      
      if (savedPreferences && isValidTimeZone(savedPreferences.timeZone)) {
        setUserTimeZoneState(savedPreferences.timeZone);
        setIsAutoDetectedState(savedPreferences.isAutoDetected);
      } else {
        // Auto-detect timezone
        const detectionResult = detectUserTimeZone();
        const detectedTimeZone = detectionResult.result || 'UTC';
        setUserTimeZoneState(detectedTimeZone);
        setIsAutoDetectedState(true);
        
        // Save the detected timezone
        const preferences: TimeZonePreferences = {
          timeZone: detectedTimeZone,
          isAutoDetected: true,
          timestamp: Date.now(),
        };
        TimeZonePersistence.saveTimeZonePreferences(preferences);
      }
      
      setHasError(false);
    } catch (error) {
      console.error('Failed to initialize timezone system:', error);
      setHasError(true);
      
      // Use fallback timezone
      setUserTimeZoneState('UTC');
      setIsAutoDetectedState(false);
    }
  }, []);

  // Update timezone preference
  const setUserTimeZone = useCallback((timeZone: string) => {
    if (isUpdating) {
      console.warn('Timezone update already in progress, skipping');
      return;
    }
    
    try {
      setIsUpdating(true);
      setHasError(false);
      
      // Validate timezone
      if (!isValidTimeZone(timeZone)) {
        console.warn(`Invalid timezone: ${timeZone}, falling back to UTC`);
        timeZone = 'UTC';
        setHasError(true);
      }
      
      // Update state
      setUserTimeZoneState(timeZone);
      setIsAutoDetectedState(false);
      
      // Persist preferences
      const preferences: TimeZonePreferences = {
        timeZone,
        isAutoDetected: false,
        timestamp: Date.now(),
      };
      
      try {
        TimeZonePersistence.saveTimeZonePreferences(preferences);
      } catch (error) {
        console.warn('Failed to persist timezone preferences:', error);
        setHasError(true);
      }
      
    } catch (error) {
      console.error('Critical error in setUserTimeZone:', error);
      setHasError(true);
    } finally {
      setTimeout(() => setIsUpdating(false), 50);
    }
  }, [isUpdating]);

  // Set business timezone
  const setBBusinessTimeZone = useCallback((timeZone: string) => {
    if (isValidTimeZone(timeZone)) {
      setBusinessTimeZoneState(timeZone);
    } else {
      console.warn(`Invalid business timezone: ${timeZone}`);
    }
  }, []);

  // Set auto-detection preference
  const setAutoDetected = useCallback((auto: boolean) => {
    if (auto) {
      // Re-detect timezone
      const detectionResult = detectUserTimeZone();
      const detectedTimeZone = detectionResult.result || 'UTC';
      setUserTimeZone(detectedTimeZone);
    }
    setIsAutoDetectedState(auto);
  }, [setUserTimeZone]);

  // Refresh timezone (re-detect)
  const refreshTimeZone = useCallback(() => {
    const detectionResult = detectUserTimeZone();
    const detectedTimeZone = detectionResult.result || 'UTC';
    setUserTimeZone(detectedTimeZone);
    setIsAutoDetectedState(true);
  }, [setUserTimeZone]);

  // Formatting methods
  const formatTime = useCallback((date: Date, options?: Intl.DateTimeFormatOptions) => {
    const result = formatTimeWithZone(date, userTimeZone, options);
    return result.result || date.toLocaleString();
  }, [userTimeZone]);

  const formatTimeWithBusinessZone = useCallback((date: Date, bizTimeZone?: string) => {
    const targetBusinessTimeZone = bizTimeZone || businessTimeZone;
    if (!targetBusinessTimeZone || targetBusinessTimeZone === userTimeZone) {
      const result = formatTimeWithZone(date, userTimeZone);
      return result.result || date.toLocaleString();
    }
    return formatDualTimeZone(date, userTimeZone, targetBusinessTimeZone);
  }, [userTimeZone, businessTimeZone]);

  const formatTimeZoneAbbr = useCallback((timeZone?: string, date?: Date) => {
    return formatTimeZoneAbbreviation(timeZone || userTimeZone, date);
  }, [userTimeZone]);

  // Utility methods
  const isDSTActiveForTimeZone = useCallback((timeZone?: string, date?: Date) => {
    return isDSTActive(timeZone || userTimeZone, date);
  }, [userTimeZone]);

  const value: TimeZoneContextValue = {
    // Core timezone state
    userTimeZone,
    setUserTimeZone,
    businessTimeZone,
    setBBusinessTimeZone,
    
    // Auto-detection state
    isAutoDetected,
    setAutoDetected,
    
    // Timezone information
    supportedTimeZones,
    isValidTimeZone,
    
    // Formatting methods
    formatTime,
    formatTimeWithBusinessZone,
    formatTimeZoneAbbr,
    
    // Utility methods
    isDSTActive: isDSTActiveForTimeZone,
    refreshTimeZone,
    
    // State flags
    mounted,
    isUpdating,
    hasError,
  };

  // Error state handling
  if (hasError && !mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-center space-y-4">
          <h2 className="text-lg font-semibold text-destructive">TimeZone System Error</h2>
          <p className="text-sm text-muted-foreground">
            There was an error initializing the timezone system. Using UTC as fallback.
          </p>
          <button 
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90"
          >
            Reload Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <TimeZoneContext.Provider value={value}>
      {children}
    </TimeZoneContext.Provider>
  );
}

export function useTimeZone() {
  const context = useContext(TimeZoneContext);
  if (context === undefined) {
    throw new Error("useTimeZone must be used within a TimeZoneProvider");
  }
  return context;
}

// Additional convenience hooks for specific use cases

/**
 * Hook for formatting times with timezone context
 * Requirements 6.1, 6.2: Easy timezone context consumption
 */
export function useTimeZoneFormatter() {
  const { formatTime, formatTimeWithBusinessZone, formatTimeZoneAbbr, userTimeZone } = useTimeZone();
  
  return {
    formatTime,
    formatTimeWithBusinessZone,
    formatTimeZoneAbbr,
    userTimeZone,
  };
}

/**
 * Hook for timezone selection and management
 * Requirements 6.1, 6.2, 6.4: Timezone preference management
 */
export function useTimeZoneSelection() {
  const { 
    userTimeZone, 
    setUserTimeZone, 
    isAutoDetected, 
    setAutoDetected, 
    supportedTimeZones, 
    refreshTimeZone,
    isValidTimeZone 
  } = useTimeZone();
  
  return {
    userTimeZone,
    setUserTimeZone,
    isAutoDetected,
    setAutoDetected,
    supportedTimeZones,
    refreshTimeZone,
    isValidTimeZone,
  };
}

/**
 * Hook for business timezone context
 * Requirements 7.3: Consistent timezone handling patterns
 */
export function useBusinessTimeZone() {
  const { 
    businessTimeZone, 
    setBBusinessTimeZone, 
    formatTimeWithBusinessZone, 
    userTimeZone 
  } = useTimeZone();
  
  return {
    businessTimeZone,
    setBBusinessTimeZone,
    formatTimeWithBusinessZone,
    userTimeZone,
    hasDifferentTimeZones: Boolean(businessTimeZone && businessTimeZone !== userTimeZone),
  };
}

/**
 * Hook for optimized timezone operations with caching
 * Requirements 7.1, 7.2: Performance optimization with caching
 */
export function useOptimizedTimeZone() {
  const { userTimeZone, businessTimeZone } = useTimeZone();
  const { 
    formatTime, 
    convertTime, 
    getAbbreviation, 
    validateTz,
    clearCaches,
    getCacheStats,
    preloadCache 
  } = useTimezoneCache();
  
  return {
    userTimeZone,
    businessTimeZone,
    formatTime,
    convertTime,
    getAbbreviation,
    validateTz,
    clearCaches,
    getCacheStats,
    preloadCache,
  };
}