/**
 * Notification Error Handling Tests
 * Tests for error handling components and utilities
 */

import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { toast } from 'sonner';
import { NotificationErrorHandler, NOTIFICATION_ERROR_CODES } from '@/lib/notification-error-handler';
import { NotificationErrorDisplay } from '@/components/notification/notification-error-display';
import { NotificationErrorBoundary } from '@/components/notification/notification-error-boundary';
import { useNotificationErrorHandling } from '@/hooks/use-notification-error-handling';

// Mock toast
jest.mock('sonner', () => ({
  toast: {
    error: jest.fn(),
    warning: jest.fn(),
    info: jest.fn(),
    success: jest.fn(),
  },
}));

// Mock component that throws errors for testing error boundary
const ErrorThrowingComponent = ({ shouldThrow }: { shouldThrow: boolean }) => {
  if (shouldThrow) {
    throw new Error('Test error for error boundary');
  }
  return <div>No error</div>;
};

// Test component for error handling hook
const TestComponent = ({ operation }: { operation: () => Promise<void> }) => {
  const errorHandling = useNotificationErrorHandling({
    context: 'Test Operation',
    showToasts: false, // Disable toasts for testing
  });

  const handleClick = async () => {
    await errorHandling.executeWithErrorHandling(operation);
  };

  return (
    <div>
      <button onClick={handleClick}>Execute Operation</button>
      {errorHandling.hasError && (
        <div data-testid="error-message">{errorHandling.getErrorMessage()}</div>
      )}
      {errorHandling.isRetrying && <div data-testid="retrying">Retrying...</div>}
      <button onClick={errorHandling.retry} disabled={!errorHandling.canRetry}>
        Retry
      </button>
      <button onClick={errorHandling.clearError}>Clear Error</button>
    </div>
  );
};

describe('NotificationErrorHandler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('parseError', () => {
    it('should parse API errors correctly', () => {
      const apiError = {
        name: 'ApiError',
        status: 401,
        message: 'Unauthorized',
      };

      const parsed = NotificationErrorHandler.parseError(apiError);

      expect(parsed.code).toBe(NOTIFICATION_ERROR_CODES.UNAUTHORIZED);
      expect(parsed.message).toBe('Authentication required');
      expect(parsed.retryable).toBe(false);
      expect(parsed.severity).toBe('high');
    });

    it('should parse network errors correctly', () => {
      const networkError = {
        name: 'NetworkError',
        message: 'Network connection failed',
      };

      const parsed = NotificationErrorHandler.parseError(networkError);

      expect(parsed.code).toBe(NOTIFICATION_ERROR_CODES.NETWORK_ERROR);
      expect(parsed.retryable).toBe(true);
      expect(parsed.severity).toBe('medium');
    });

    it('should handle unknown errors', () => {
      const unknownError = new Error('Something went wrong');

      const parsed = NotificationErrorHandler.parseError(unknownError);

      expect(parsed.code).toBe(NOTIFICATION_ERROR_CODES.UNKNOWN_ERROR);
      expect(parsed.details).toBe('Something went wrong');
      expect(parsed.retryable).toBe(true);
    });
  });

  describe('withRetry', () => {
    it('should retry retryable operations', async () => {
      let attempts = 0;
      const operation = jest.fn().mockImplementation(() => {
        attempts++;
        if (attempts < 3) {
          throw new Error('Temporary failure');
        }
        return 'success';
      });

      const result = await NotificationErrorHandler.withRetry(operation, {
        maxRetries: 3,
        baseDelay: 10, // Short delay for testing
      });

      expect(result).toBe('success');
      expect(operation).toHaveBeenCalledTimes(3);
    });

    it('should not retry non-retryable operations', async () => {
      const operation = jest.fn().mockRejectedValue({
        name: 'ApiError',
        status: 401,
        message: 'Unauthorized',
      });

      await expect(
        NotificationErrorHandler.withRetry(operation, {
          maxRetries: 3,
          baseDelay: 10,
        })
      ).rejects.toMatchObject({
        status: 401,
      });

      expect(operation).toHaveBeenCalledTimes(1);
    });

    it('should respect max retries', async () => {
      const operation = jest.fn().mockRejectedValue(new Error('Always fails'));

      await expect(
        NotificationErrorHandler.withRetry(operation, {
          maxRetries: 2,
          baseDelay: 10,
        })
      ).rejects.toThrow('Always fails');

      expect(operation).toHaveBeenCalledTimes(3); // Initial + 2 retries
    });
  });

  describe('handleError', () => {
    it('should show appropriate toast based on severity', () => {
      const criticalError = {
        name: 'ApiError',
        status: 500,
        message: 'Server error',
      };

      NotificationErrorHandler.handleError(criticalError, 'Test Context');

      expect(toast.error).toHaveBeenCalledWith(
        'Test Context: Server temporarily unavailable',
        expect.objectContaining({
          description: expect.any(String),
        })
      );
    });
  });
});

describe('NotificationErrorDisplay', () => {
  it('should render error message and details', () => {
    const error = {
      code: NOTIFICATION_ERROR_CODES.NETWORK_ERROR,
      message: 'Network connection failed',
      details: 'Please check your internet connection.',
      severity: 'medium' as const,
      retryable: true,
    };

    render(<NotificationErrorDisplay error={error} />);

    expect(screen.getByText('Network connection failed')).toBeInTheDocument();
    expect(screen.getByText('Please check your internet connection.')).toBeInTheDocument();
  });

  it('should show retry button for retryable errors', () => {
    const error = {
      code: NOTIFICATION_ERROR_CODES.NETWORK_ERROR,
      message: 'Network connection failed',
      details: 'Please check your internet connection.',
      severity: 'medium' as const,
      retryable: true,
    };

    const onRetry = jest.fn();
    render(<NotificationErrorDisplay error={error} onRetry={onRetry} />);

    const retryButton = screen.getByText('Try Again');
    expect(retryButton).toBeInTheDocument();

    fireEvent.click(retryButton);
    expect(onRetry).toHaveBeenCalled();
  });

  it('should not show retry button for non-retryable errors', () => {
    const error = {
      code: NOTIFICATION_ERROR_CODES.UNAUTHORIZED,
      message: 'Authentication required',
      details: 'Please log in again.',
      severity: 'high' as const,
      retryable: false,
    };

    render(<NotificationErrorDisplay error={error} />);

    expect(screen.queryByText('Try Again')).not.toBeInTheDocument();
  });

  it('should render in compact mode', () => {
    const error = {
      code: NOTIFICATION_ERROR_CODES.NETWORK_ERROR,
      message: 'Network connection failed',
      details: 'Please check your internet connection.',
      severity: 'medium' as const,
      retryable: true,
    };

    render(<NotificationErrorDisplay error={error} compact />);

    // In compact mode, should still show the message
    expect(screen.getByText('Network connection failed')).toBeInTheDocument();
  });
});

describe('NotificationErrorBoundary', () => {
  // Suppress console.error for these tests
  const originalError = console.error;
  beforeAll(() => {
    console.error = jest.fn();
  });

  afterAll(() => {
    console.error = originalError;
  });

  it('should catch and display errors', () => {
    render(
      <NotificationErrorBoundary context="Test Component">
        <ErrorThrowingComponent shouldThrow={true} />
      </NotificationErrorBoundary>
    );

    expect(screen.getByText('Test Component Error')).toBeInTheDocument();
    expect(screen.getByText(/An unexpected error occurred/)).toBeInTheDocument();
  });

  it('should render children when no error', () => {
    render(
      <NotificationErrorBoundary context="Test Component">
        <ErrorThrowingComponent shouldThrow={false} />
      </NotificationErrorBoundary>
    );

    expect(screen.getByText('No error')).toBeInTheDocument();
  });

  it('should provide retry functionality', async () => {
    const { rerender } = render(
      <NotificationErrorBoundary context="Test Component">
        <ErrorThrowingComponent shouldThrow={true} />
      </NotificationErrorBoundary>
    );

    expect(screen.getByText('Test Component Error')).toBeInTheDocument();

    const retryButton = screen.getByText('Try Again');
    fireEvent.click(retryButton);

    // After retry, component should re-render
    rerender(
      <NotificationErrorBoundary context="Test Component">
        <ErrorThrowingComponent shouldThrow={false} />
      </NotificationErrorBoundary>
    );

    await waitFor(() => {
      expect(screen.getByText('No error')).toBeInTheDocument();
    });
  });
});

describe('useNotificationErrorHandling', () => {
  it('should handle successful operations', async () => {
    const successfulOperation = jest.fn().mockResolvedValue('success');

    render(<TestComponent operation={successfulOperation} />);

    const executeButton = screen.getByText('Execute Operation');
    fireEvent.click(executeButton);

    await waitFor(() => {
      expect(successfulOperation).toHaveBeenCalled();
    });

    expect(screen.queryByTestId('error-message')).not.toBeInTheDocument();
  });

  it('should handle failed operations', async () => {
    const failedOperation = jest.fn().mockRejectedValue(new Error('Operation failed'));

    render(<TestComponent operation={failedOperation} />);

    const executeButton = screen.getByText('Execute Operation');
    fireEvent.click(executeButton);

    await waitFor(() => {
      expect(screen.getByTestId('error-message')).toBeInTheDocument();
    });

    expect(screen.getByTestId('error-message')).toHaveTextContent('Operation failed');
  });

  it('should provide retry functionality', async () => {
    let attempts = 0;
    const retryableOperation = jest.fn().mockImplementation(() => {
      attempts++;
      if (attempts === 1) {
        return Promise.reject(new Error('First attempt failed'));
      }
      return Promise.resolve('success');
    });

    render(<TestComponent operation={retryableOperation} />);

    // First execution fails
    const executeButton = screen.getByText('Execute Operation');
    fireEvent.click(executeButton);

    await waitFor(() => {
      expect(screen.getByTestId('error-message')).toBeInTheDocument();
    });

    // Retry should succeed
    const retryButton = screen.getByText('Retry');
    fireEvent.click(retryButton);

    await waitFor(() => {
      expect(screen.queryByTestId('error-message')).not.toBeInTheDocument();
    });

    expect(retryableOperation).toHaveBeenCalledTimes(2);
  });

  it('should clear errors', async () => {
    const failedOperation = jest.fn().mockRejectedValue(new Error('Operation failed'));

    render(<TestComponent operation={failedOperation} />);

    const executeButton = screen.getByText('Execute Operation');
    fireEvent.click(executeButton);

    await waitFor(() => {
      expect(screen.getByTestId('error-message')).toBeInTheDocument();
    });

    const clearButton = screen.getByText('Clear Error');
    fireEvent.click(clearButton);

    expect(screen.queryByTestId('error-message')).not.toBeInTheDocument();
  });
});

describe('Error Recovery Actions', () => {
  it('should provide appropriate recovery actions for different error types', () => {
    const unauthorizedError = {
      code: NOTIFICATION_ERROR_CODES.UNAUTHORIZED,
      message: 'Authentication required',
      details: 'Please log in again.',
      severity: 'high' as const,
      retryable: false,
    };

    render(<NotificationErrorDisplay error={unauthorizedError} />);

    expect(screen.getByText('Sign In Again')).toBeInTheDocument();
  });

  it('should provide network-specific recovery actions', () => {
    const networkError = {
      code: NOTIFICATION_ERROR_CODES.NETWORK_ERROR,
      message: 'Network connection failed',
      details: 'Please check your internet connection.',
      severity: 'medium' as const,
      retryable: true,
    };

    render(<NotificationErrorDisplay error={networkError} />);

    expect(screen.getByText('Check Connection')).toBeInTheDocument();
  });
});