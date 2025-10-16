import { useState, useCallback } from 'react';

interface RetryOptions {
  maxAttempts?: number;
  delay?: number;
  backoff?: boolean;
}

interface RetryState {
  isRetrying: boolean;
  attempts: number;
  lastError: Error | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function useRetry<T extends (...args: any[]) => Promise<any>>(
  asyncFunction: T,
  options: RetryOptions = {}
) {
  const { maxAttempts = 3, delay = 1000, backoff = true } = options;
  
  const [retryState, setRetryState] = useState<RetryState>({
    isRetrying: false,
    attempts: 0,
    lastError: null,
  });

  const executeWithRetry = useCallback(async (...args: Parameters<T>): Promise<Awaited<ReturnType<T>>> => {
    let currentAttempt = 0;
    let lastError: Error;

    setRetryState(prev => ({ ...prev, isRetrying: true, attempts: 0 }));

    while (currentAttempt < maxAttempts) {
      try {
        const result = await asyncFunction(...args);
        setRetryState({
          isRetrying: false,
          attempts: currentAttempt + 1,
          lastError: null,
        });
        return result;
      } catch (error) {
        currentAttempt++;
        lastError = error instanceof Error ? error : new Error(String(error));
        
        setRetryState(prev => ({
          ...prev,
          attempts: currentAttempt,
          lastError,
        }));

        // If this was the last attempt, throw the error
        if (currentAttempt >= maxAttempts) {
          setRetryState(prev => ({ ...prev, isRetrying: false }));
          throw lastError;
        }

        // Wait before retrying
        const waitTime = backoff ? delay * Math.pow(2, currentAttempt - 1) : delay;
        await new Promise(resolve => setTimeout(resolve, waitTime));
      }
    }

    // This should never be reached, but TypeScript requires it
    setRetryState(prev => ({ ...prev, isRetrying: false }));
    throw lastError!;
  }, [asyncFunction, maxAttempts, delay, backoff]);

  const reset = useCallback(() => {
    setRetryState({
      isRetrying: false,
      attempts: 0,
      lastError: null,
    });
  }, []);

  return {
    executeWithRetry,
    reset,
    ...retryState,
  };
}