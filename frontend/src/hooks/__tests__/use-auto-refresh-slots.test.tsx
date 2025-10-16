import { renderHook, act } from '@testing-library/react';
import { useAutoRefreshSlots } from '../use-auto-refresh-slots';

// Mock timers
jest.useFakeTimers();

describe('useAutoRefreshSlots', () => {
  let mockOnRefresh: jest.Mock;

  beforeEach(() => {
    mockOnRefresh = jest.fn();
    jest.clearAllTimers();
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  it('should not start auto-refresh when disabled', () => {
    renderHook(() =>
      useAutoRefreshSlots({
        isEnabled: false,
        onRefresh: mockOnRefresh,
        refreshInterval: 1000,
      })
    );

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    expect(mockOnRefresh).not.toHaveBeenCalled();
  });

  it('should start auto-refresh when enabled', () => {
    renderHook(() =>
      useAutoRefreshSlots({
        isEnabled: true,
        onRefresh: mockOnRefresh,
        refreshInterval: 1000,
      })
    );

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });

  it('should call onRefresh at specified intervals', () => {
    renderHook(() =>
      useAutoRefreshSlots({
        isEnabled: true,
        onRefresh: mockOnRefresh,
        refreshInterval: 1000,
      })
    );

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(mockOnRefresh).toHaveBeenCalledTimes(3);
  });

  it('should stop auto-refresh when disabled', () => {
    const { rerender } = renderHook(
      ({ isEnabled }) =>
        useAutoRefreshSlots({
          isEnabled,
          onRefresh: mockOnRefresh,
          refreshInterval: 1000,
        }),
      { initialProps: { isEnabled: true } }
    );

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);

    rerender({ isEnabled: false });

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    // Should not have been called again after disabling
    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });

  it('should clean up interval on unmount', () => {
    const { unmount } = renderHook(() =>
      useAutoRefreshSlots({
        isEnabled: true,
        onRefresh: mockOnRefresh,
        refreshInterval: 1000,
      })
    );

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);

    unmount();

    act(() => {
      jest.advanceTimersByTime(2000);
    });

    // Should not have been called after unmount
    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });

  it('should respect custom refresh interval', () => {
    renderHook(() =>
      useAutoRefreshSlots({
        isEnabled: true,
        onRefresh: mockOnRefresh,
        refreshInterval: 2000, // 2 seconds
      })
    );

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(mockOnRefresh).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(1000);
    });

    expect(mockOnRefresh).toHaveBeenCalledTimes(1);
  });
});