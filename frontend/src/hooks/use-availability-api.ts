import { useState, useCallback } from 'react';
import { 
    updateBusinessWithAvailabilityEnhanced,
    createBusinessWithAvailabilityEnhanced,
    validateAvailabilityData,
    ApiError,
    NetworkError,
    AvailabilityValidationError,
    CreateBusinessWithAvailabilityData
} from '@/lib/api';
import { toast } from 'sonner';

interface UseAvailabilityApiOptions {
    onSuccess?: (data: any) => void;
    onError?: (error: Error) => void;
    enableOptimisticUpdates?: boolean;
}

interface AvailabilityApiState {
    isLoading: boolean;
    error: string | null;
    isRetrying: boolean;
    retryCount: number;
}

export function useAvailabilityApi(options: UseAvailabilityApiOptions = {}) {
    const { onSuccess, onError, enableOptimisticUpdates = true } = options;
    
    const [state, setState] = useState<AvailabilityApiState>({
        isLoading: false,
        error: null,
        isRetrying: false,
        retryCount: 0
    });

    const clearError = useCallback(() => {
        setState(prev => ({ ...prev, error: null }));
    }, []);

    const handleError = useCallback((error: Error, context: string) => {
        let errorMessage = `Failed to ${context}`;
        
        if (error instanceof AvailabilityValidationError) {
            errorMessage = `Validation failed: ${error.message}`;
            if (error.validationErrors.length > 0) {
                const validationMessages = error.validationErrors.map(e => e.message).join(', ');
                errorMessage += ` (${validationMessages})`;
            }
        } else if (error instanceof NetworkError) {
            errorMessage = `Network error: ${error.message}`;
        } else if (error instanceof ApiError) {
            errorMessage = `Server error: ${error.message}`;
        } else {
            errorMessage = error.message || errorMessage;
        }

        setState(prev => ({ 
            ...prev, 
            error: errorMessage, 
            isLoading: false, 
            isRetrying: false 
        }));
        
        toast.error(errorMessage);
        onError?.(error);
    }, [onError]);

    const updateAvailabilityOnly = useCallback(async (
        businessId: string,
        availability: Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>,
        optimisticUpdateCallback?: (data: any) => void,
        optimisticRevertCallback?: (data: any) => void
    ) => {
        // Validate data before making API call
        const validation = validateAvailabilityData(availability);
        if (!validation.isValid) {
            const error = new Error(`Validation failed: ${validation.errors.join(', ')}`);
            handleError(error, 'update availability');
            return null;
        }

        setState(prev => ({ ...prev, isLoading: true, error: null, retryCount: 0 }));

        try {
            const result = await updateBusinessWithAvailabilityEnhanced(businessId, { availability }, {
                optimistic: enableOptimisticUpdates,
                onOptimisticUpdate: optimisticUpdateCallback,
                onOptimisticRevert: optimisticRevertCallback
            });

            setState(prev => ({ ...prev, isLoading: false, isRetrying: false }));
            toast.success('Availability updated successfully');
            onSuccess?.(result);
            return result;
        } catch (error) {
            handleError(error as Error, 'update availability');
            return null;
        }
    }, [enableOptimisticUpdates, handleError, onSuccess]);

    const createBusinessWithAvailability = useCallback(async (
        data: CreateBusinessWithAvailabilityData
    ) => {
        // Validate availability data if provided
        if (data.availability) {
            const validation = validateAvailabilityData(data.availability);
            if (!validation.isValid) {
                const error = new Error(`Validation failed: ${validation.errors.join(', ')}`);
                handleError(error, 'create business');
                return null;
            }
        }

        setState(prev => ({ ...prev, isLoading: true, error: null, retryCount: 0 }));

        try {
            const result = await createBusinessWithAvailabilityEnhanced(data);
            
            setState(prev => ({ ...prev, isLoading: false, isRetrying: false }));
            toast.success('Business created successfully');
            onSuccess?.(result);
            return result;
        } catch (error) {
            handleError(error as Error, 'create business');
            return null;
        }
    }, [handleError, onSuccess]);

    const updateBusinessWithAvailability = useCallback(async (
        businessId: string,
        data: Partial<CreateBusinessWithAvailabilityData>,
        optimisticUpdateCallback?: (data: any) => void,
        optimisticRevertCallback?: (data: any) => void
    ) => {
        // Validate availability data if provided
        if (data.availability) {
            const validation = validateAvailabilityData(data.availability);
            if (!validation.isValid) {
                const error = new Error(`Validation failed: ${validation.errors.join(', ')}`);
                handleError(error, 'update business');
                return null;
            }
        }

        setState(prev => ({ ...prev, isLoading: true, error: null, retryCount: 0 }));

        try {
            const result = await updateBusinessWithAvailabilityEnhanced(businessId, data, {
                optimistic: enableOptimisticUpdates,
                onOptimisticUpdate: optimisticUpdateCallback,
                onOptimisticRevert: optimisticRevertCallback
            });

            setState(prev => ({ ...prev, isLoading: false, isRetrying: false }));
            toast.success('Business updated successfully');
            onSuccess?.(result);
            return result;
        } catch (error) {
            handleError(error as Error, 'update business');
            return null;
        }
    }, [enableOptimisticUpdates, handleError, onSuccess]);

    const retry = useCallback(async (retryFunction: () => Promise<any>) => {
        setState(prev => ({ 
            ...prev, 
            isRetrying: true, 
            retryCount: prev.retryCount + 1,
            error: null 
        }));

        try {
            const result = await retryFunction();
            setState(prev => ({ ...prev, isRetrying: false }));
            return result;
        } catch (error) {
            setState(prev => ({ ...prev, isRetrying: false }));
            throw error;
        }
    }, []);

    return {
        ...state,
        updateAvailabilityOnly,
        createBusinessWithAvailability,
        updateBusinessWithAvailability,
        clearError,
        retry
    };
}