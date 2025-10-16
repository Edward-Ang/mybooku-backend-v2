"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getTodaysUpcomingCount } from '@/lib/api';

interface BookingBadgeContextType {
  count: number;
  loading: boolean;
  error: string | null;
  refreshCount: () => void;
  updateCount: (newCount: number) => void;
}

const BookingBadgeContext = createContext<BookingBadgeContextType | undefined>(undefined);

export function BookingBadgeProvider({ children }: { children: React.ReactNode }) {
  const [count, setCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchCount = useCallback(async () => {
    try {
      // Get selected business from localStorage (client-side only)
      if (typeof window === 'undefined') {
        setCount(0);
        setLoading(false);
        return;
      }

      const selectedBusinessId = localStorage.getItem("selectedBusinessId");
      if (!selectedBusinessId) {
        setCount(0);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError(null);

      const result = await getTodaysUpcomingCount(selectedBusinessId);
      setCount(result.count);
    } catch (err) {
      console.error('Failed to fetch booking badge count:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch count');
      setCount(0);
    } finally {
      setLoading(false);
    }
  }, []);

  // Manual update function for when bookings change
  const updateCount = useCallback((newCount: number) => {
    setCount(newCount);
  }, []);

  // Refresh function for manual updates
  const refreshCount = useCallback(() => {
    fetchCount();
  }, [fetchCount]);

  // Initial fetch
  useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  // Auto-refresh every 1 minutes to keep count updated
  useEffect(() => {
    const interval = setInterval(() => {
      fetchCount();
    }, 1 * 60 * 1000); // 1 minutes

    return () => clearInterval(interval);
  }, [fetchCount]);

  const value: BookingBadgeContextType = {
    count,
    loading,
    error,
    refreshCount,
    updateCount,
  };

  return (
    <BookingBadgeContext.Provider value={value}>
      {children}
    </BookingBadgeContext.Provider>
  );
}

export function useBookingBadge() {
  const context = useContext(BookingBadgeContext);
  if (context === undefined) {
    throw new Error('useBookingBadge must be used within a BookingBadgeProvider');
  }
  return context;
}