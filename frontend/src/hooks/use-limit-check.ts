'use client';

import { useState, useEffect } from 'react';
import { subscriptionApi } from '@/lib/subscription-api';
import { LimitType, LimitCheckResult } from '@/types/subscription';

interface UseLimitCheckOptions {
  limitType: LimitType;
  businessId?: string;
  autoCheck?: boolean;
}

interface UseLimitCheckReturn {
  data: LimitCheckResult | null;
  loading: boolean;
  error: string | null;
  checkLimit: () => Promise<LimitCheckResult | null>;
  refetch: () => Promise<void>;
}

export function useLimitCheck({
  limitType,
  businessId,
  autoCheck = true
}: UseLimitCheckOptions): UseLimitCheckReturn {
  const [data, setData] = useState<LimitCheckResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkLimit = async (): Promise<LimitCheckResult | null> => {
    try {
      setLoading(true);
      setError(null);

      const result = await subscriptionApi.checkLimit({
        limitType,
        businessId
      });

      setData(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to check limit';
      setError(errorMessage);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const refetch = async () => {
    await checkLimit();
  };

  useEffect(() => {
    if (autoCheck) {
      checkLimit();
    }
  }, [limitType, businessId, autoCheck]);

  return {
    data,
    loading,
    error,
    checkLimit,
    refetch
  };
}

// Hook for checking multiple limits at once
interface UseMultipleLimitsOptions {
  limits: Array<{
    limitType: LimitType;
    businessId?: string;
  }>;
  autoCheck?: boolean;
}

interface UseMultipleLimitsReturn {
  data: Record<string, LimitCheckResult>;
  loading: boolean;
  error: string | null;
  checkAllLimits: () => Promise<void>;
  refetch: () => Promise<void>;
}

export function useMultipleLimits({
  limits,
  autoCheck = true
}: UseMultipleLimitsOptions): UseMultipleLimitsReturn {
  const [data, setData] = useState<Record<string, LimitCheckResult>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkAllLimits = async () => {
    try {
      setLoading(true);
      setError(null);

      const results = await Promise.all(
        limits.map(limit =>
          subscriptionApi.checkLimit(limit)
        )
      );

      const newData: Record<string, LimitCheckResult> = {};
      limits.forEach((limit, index) => {
        const key = `${limit.limitType}${limit.businessId ? `-${limit.businessId}` : ''}`;
        newData[key] = results[index];
      });

      setData(newData);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to check limits';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const refetch = async () => {
    await checkAllLimits();
  };

  useEffect(() => {
    if (autoCheck && limits.length > 0) {
      checkAllLimits();
    }
  }, [limits, autoCheck]);

  return {
    data,
    loading,
    error,
    checkAllLimits,
    refetch
  };
}