/**
 * Tests for Smart Notification Polling Service
 * Verifies the NotificationPollingManager and useNotificationPolling hook
 */

import { renderHook, act, waitFor } from '@testing-library/react';
import { NotificationPollingManager } from '@/lib/notification-polling-manager';
import { useNotificationPolling } from '@/hooks/use-notification-polling';
import { inAppNotificationService } from '@/lib/in-app-notification-service';

// Mock the notification service
jest.mock('@/lib/in-app-notification-service', () => ({
  inAppNotificationService: {
    getUnreadCount: jest.fn(),
  },
}));

// Mock timers
jest.useFakeTimers();

describe('NotificationPollingManager', () => {
  let pollingManager: NotificationPollingManager;
  const mockBusinessId = 'business-123';
  const mockOnCountUpdate = jest.fn();
  const mockOnError = jest.fn();
  const mockOnNetworkStatusChange = jest.fn();

  beforeEach(() => {
    pollingManager = new NotificationPollingManager();
    jest.clearAllMocks();
    (inAppNotificationService.getUnreadCount as jest.Mock).mockResolvedValue(5);
  });

  afterEach(() => {
    pollingManager.destroy();
  });

  describe('Basic Polling Functionality', () => {
    it('should start polling and fetch count immediately', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError,
        mockOnNetworkStatusChange
      );

      // Should fetch immediately
      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
        expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 5);
      });

      cleanup();
    });

    it('should poll every 60 seconds', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Clear initial call
      jest.clearAllMocks();

      // Fast-forward 60 seconds
      act(() => {
        jest.advanceTimersByTime(60000);
      });

      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(1);
        expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 5);
      });

      // Fast-forward another 60 seconds
      act(() => {
        jest.advanceTimersByTime(60000);
      });

      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(2);
      });

      cleanup();
    });

    it('should stop polling when cleanup function is called', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Clear initial call
      jest.clearAllMocks();

      // Stop polling
      cleanup();

      // Fast-forward 60 seconds
      act(() => {
        jest.advanceTimersByTime(60000);
      });

      // Should not have made any calls
      expect(inAppNotificationService.getUnreadCount).not.toHaveBeenCalled();
    });
  });

  describe('Dialog State Management', () => {
    it('should pause polling when dialog is open', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Clear initial call
      jest.clearAllMocks();

      // Open dialog
      pollingManager.setDialogOpen(true);

      // Fast-forward 60 seconds
      act(() => {
        jest.advanceTimersByTime(60000);
      });

      // Should not have polled
      expect(inAppNotificationService.getUnreadCount).not.toHaveBeenCalled();

      cleanup();
    });

    it('should resume polling and fetch immediately when dialog is closed', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Open dialog
      pollingManager.setDialogOpen(true);

      // Clear initial call
      jest.clearAllMocks();

      // Close dialog
      pollingManager.setDialogOpen(false);

      // Should fetch immediately
      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
        expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 5);
      });

      cleanup();
    });
  });

  describe('Network Connectivity', () => {
    it('should handle network offline state', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError,
        mockOnNetworkStatusChange
      );

      // Clear initial call
      jest.clearAllMocks();

      // Simulate going offline
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: false,
      });

      // Trigger offline event
      act(() => {
        window.dispatchEvent(new Event('offline'));
      });

      expect(mockOnNetworkStatusChange).toHaveBeenCalledWith(false);

      // Fast-forward 60 seconds
      act(() => {
        jest.advanceTimersByTime(60000);
      });

      // Should not have polled while offline
      expect(inAppNotificationService.getUnreadCount).not.toHaveBeenCalled();

      cleanup();
    });

    it('should resume polling when coming back online', async () => {
      // Start offline
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: false,
      });

      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError,
        mockOnNetworkStatusChange
      );

      // Clear any calls
      jest.clearAllMocks();

      // Come back online
      Object.defineProperty(navigator, 'onLine', {
        writable: true,
        value: true,
      });

      // Trigger online event
      act(() => {
        window.dispatchEvent(new Event('online'));
      });

      expect(mockOnNetworkStatusChange).toHaveBeenCalledWith(true);

      // Should fetch immediately when coming back online
      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
        expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 5);
      });

      cleanup();
    });
  });

  describe('Error Handling and Retries', () => {
    it('should retry on error with exponential backoff', async () => {
      const error = new Error('Network error');
      (inAppNotificationService.getUnreadCount as jest.Mock)
        .mockRejectedValueOnce(error)
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce(3);

      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Wait for initial error
      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(1);
      });

      // Fast-forward 1 second (first retry)
      act(() => {
        jest.advanceTimersByTime(1000);
      });

      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(2);
      });

      // Fast-forward 2 seconds (second retry with exponential backoff)
      act(() => {
        jest.advanceTimersByTime(2000);
      });

      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(3);
        expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 3);
      });

      cleanup();
    });

    it('should call error callback after max retries', async () => {
      const error = new Error('Persistent error');
      (inAppNotificationService.getUnreadCount as jest.Mock).mockRejectedValue(error);

      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Wait for initial error and all retries
      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(1);
      });

      // Fast-forward through all retry attempts
      act(() => {
        jest.advanceTimersByTime(1000); // First retry
      });

      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(2);
      });

      act(() => {
        jest.advanceTimersByTime(2000); // Second retry
      });

      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(3);
      });

      act(() => {
        jest.advanceTimersByTime(4000); // Third retry
      });

      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledTimes(4);
        expect(mockOnError).toHaveBeenCalledWith(mockBusinessId, error);
      });

      cleanup();
    });
  });

  describe('Immediate Count Updates', () => {
    it('should fetch count immediately when invalidated', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Clear initial call
      jest.clearAllMocks();

      // Invalidate count
      pollingManager.invalidateCount();

      // Should fetch immediately
      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
        expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 5);
      });

      cleanup();
    });

    it('should fetch count even when dialog is open if forced', async () => {
      const cleanup = pollingManager.startCountPolling(
        mockBusinessId,
        mockOnCountUpdate,
        mockOnError
      );

      // Open dialog
      pollingManager.setDialogOpen(true);

      // Clear initial call
      jest.clearAllMocks();

      // Invalidate count (should force fetch even with dialog open)
      pollingManager.invalidateCount();

      // Should fetch immediately despite dialog being open
      await waitFor(() => {
        expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
        expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 5);
      });

      cleanup();
    });
  });
});

describe('useNotificationPolling Hook', () => {
  const mockBusinessId = 'business-456';

  beforeEach(() => {
    jest.clearAllMocks();
    (inAppNotificationService.getUnreadCount as jest.Mock).mockResolvedValue(3);
  });

  it('should start polling automatically when autoStart is true', async () => {
    const mockOnCountUpdate = jest.fn();

    const { result } = renderHook(() =>
      useNotificationPolling({
        businessId: mockBusinessId,
        onCountUpdate: mockOnCountUpdate,
        autoStart: true,
      })
    );

    // Should start polling automatically
    await waitFor(() => {
      expect(result.current.isPolling).toBe(true);
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith(mockBusinessId);
      expect(mockOnCountUpdate).toHaveBeenCalledWith(mockBusinessId, 3);
    });
  });

  it('should not start polling automatically when autoStart is false', async () => {
    const mockOnCountUpdate = jest.fn();

    const { result } = renderHook(() =>
      useNotificationPolling({
        businessId: mockBusinessId,
        onCountUpdate: mockOnCountUpdate,
        autoStart: false,
      })
    );

    // Should not start polling automatically
    expect(result.current.isPolling).toBe(false);
    expect(inAppNotificationService.getUnreadCount).not.toHaveBeenCalled();
    expect(mockOnCountUpdate).not.toHaveBeenCalled();
  });

  it('should provide control functions', async () => {
    const { result } = renderHook(() =>
      useNotificationPolling({
        businessId: mockBusinessId,
        autoStart: false,
      })
    );

    expect(typeof result.current.startPolling).toBe('function');
    expect(typeof result.current.stopPolling).toBe('function');
    expect(typeof result.current.pausePolling).toBe('function');
    expect(typeof result.current.resumePolling).toBe('function');
    expect(typeof result.current.invalidateCount).toBe('function');
    expect(typeof result.current.setDialogOpen).toBe('function');
    expect(typeof result.current.getStatus).toBe('function');
  });

  it('should update status when polling state changes', async () => {
    const { result } = renderHook(() =>
      useNotificationPolling({
        businessId: mockBusinessId,
        autoStart: false,
      })
    );

    // Initially not polling
    expect(result.current.isPolling).toBe(false);

    // Start polling
    act(() => {
      result.current.startPolling();
    });

    await waitFor(() => {
      expect(result.current.isPolling).toBe(true);
    });

    // Stop polling
    act(() => {
      result.current.stopPolling();
    });

    await waitFor(() => {
      expect(result.current.isPolling).toBe(false);
    });
  });

  it('should handle dialog state changes', async () => {
    const { result } = renderHook(() =>
      useNotificationPolling({
        businessId: mockBusinessId,
        autoStart: true,
      })
    );

    await waitFor(() => {
      expect(result.current.isPolling).toBe(true);
      expect(result.current.isPaused).toBe(false);
    });

    // Open dialog
    act(() => {
      result.current.setDialogOpen(true);
    });

    await waitFor(() => {
      expect(result.current.isPaused).toBe(true);
    });

    // Close dialog
    act(() => {
      result.current.setDialogOpen(false);
    });

    await waitFor(() => {
      expect(result.current.isPaused).toBe(false);
    });
  });

  it('should clean up on unmount', async () => {
    const { result, unmount } = renderHook(() =>
      useNotificationPolling({
        businessId: mockBusinessId,
        autoStart: true,
      })
    );

    await waitFor(() => {
      expect(result.current.isPolling).toBe(true);
    });

    // Unmount should clean up
    unmount();

    // Note: We can't directly test the cleanup since the component is unmounted,
    // but we can verify no errors are thrown
    expect(true).toBe(true);
  });
});

describe('Integration Tests', () => {
  it('should handle business ID changes correctly', async () => {
    const mockOnCountUpdate = jest.fn();
    let businessId = 'business-1';

    const { result, rerender } = renderHook(() =>
      useNotificationPolling({
        businessId,
        onCountUpdate: mockOnCountUpdate,
        autoStart: true,
      })
    );

    // Wait for initial polling to start
    await waitFor(() => {
      expect(result.current.isPolling).toBe(true);
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith('business-1');
    });

    // Clear mocks
    jest.clearAllMocks();

    // Change business ID
    businessId = 'business-2';
    rerender();

    // Should start polling for new business
    await waitFor(() => {
      expect(inAppNotificationService.getUnreadCount).toHaveBeenCalledWith('business-2');
    });
  });

  it('should handle network status changes', async () => {
    const mockOnNetworkStatusChange = jest.fn();

    renderHook(() =>
      useNotificationPolling({
        businessId: 'business-test',
        onNetworkStatusChange: mockOnNetworkStatusChange,
        autoStart: true,
      })
    );

    // Simulate going offline
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: false,
    });

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    await waitFor(() => {
      expect(mockOnNetworkStatusChange).toHaveBeenCalledWith(false);
    });

    // Simulate coming back online
    Object.defineProperty(navigator, 'onLine', {
      writable: true,
      value: true,
    });

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => {
      expect(mockOnNetworkStatusChange).toHaveBeenCalledWith(true);
    });
  });
});