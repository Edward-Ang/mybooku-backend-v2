/**
 * Smart Notification Polling Manager
 * Implements intelligent count polling with network awareness and dialog state management
 */

import { inAppNotificationService } from '@/lib/in-app-notification-service';
import { NotificationErrorHandler } from '@/lib/notification-error-handler';

interface PollingConfig {
  interval: number; // Polling interval in milliseconds (default: 60000 = 1 minute)
  maxRetries: number; // Maximum retry attempts (default: 3)
  baseDelay: number; // Base delay for exponential backoff (default: 1000ms)
  backoffMultiplier: number; // Multiplier for exponential backoff (default: 2)
}

interface CountUpdateCallback {
  (businessId: string, count: number): void;
}

interface ErrorCallback {
  (businessId: string, error: Error): void;
}

interface NetworkStatusCallback {
  (isOnline: boolean): void;
}

const DEFAULT_CONFIG: PollingConfig = {
  interval: 60000, // 1 minute
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  backoffMultiplier: 2,
};

// Helper function to check if we're in browser environment
const isBrowser = () => typeof window !== 'undefined';

export class NotificationPollingManager {
  private pollingInterval: NodeJS.Timeout | null = null;
  private currentBusinessId: string | null = null;
  private isDialogOpen: boolean = false;
  private isOnline: boolean = isBrowser() ? navigator.onLine : true;
  private isPaused: boolean = false;
  private lastCountFetch: Date | null = null;
  private retryAttempts: Map<string, number> = new Map();
  private config: PollingConfig;
  
  // Callbacks
  private onCountUpdate: CountUpdateCallback | null = null;
  private onError: ErrorCallback | null = null;
  private onNetworkStatusChange: NetworkStatusCallback | null = null;
  
  // Network event listeners
  private onlineHandler: () => void;
  private offlineHandler: () => void;

  constructor(config: Partial<PollingConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    
    // Bind network event handlers
    this.onlineHandler = this.handleOnline.bind(this);
    this.offlineHandler = this.handleOffline.bind(this);
    
    // Set up network connectivity detection only in browser
    if (isBrowser()) {
      this.setupNetworkDetection();
    }
  }

  /**
   * Start count polling for a specific business
   */
  startCountPolling(
    businessId: string,
    onCountUpdate: CountUpdateCallback,
    onError?: ErrorCallback,
    onNetworkStatusChange?: NetworkStatusCallback
  ): () => void {
    // Clean up existing polling
    this.stopPolling();
    
    // Set up new polling
    this.currentBusinessId = businessId;
    this.onCountUpdate = onCountUpdate;
    this.onError = onError || null;
    this.onNetworkStatusChange = onNetworkStatusChange || null;
    this.isPaused = false;
    
    // Reset retry attempts
    this.retryAttempts.clear();
    
    // Initial fetch if online
    if (this.isOnline) {
      this.fetchCount();
    }
    
    // Set up interval polling
    this.pollingInterval = setInterval(() => {
      if (this.shouldPoll()) {
        this.fetchCount();
      }
    }, this.config.interval);
    
    console.log(`Started count polling for business: ${businessId}`);
    
    // Return cleanup function
    return () => this.stopPolling();
  }

  /**
   * Stop all polling
   */
  stopPolling(): void {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
    
    this.currentBusinessId = null;
    this.onCountUpdate = null;
    this.onError = null;
    this.onNetworkStatusChange = null;
    this.isPaused = false;
    this.retryAttempts.clear();
    
    console.log('Stopped count polling');
  }

  /**
   * Pause polling (e.g., when dialog is open)
   */
  pausePolling(): void {
    this.isPaused = true;
    console.log('Paused count polling');
  }

  /**
   * Resume polling
   */
  resumePolling(): void {
    this.isPaused = false;
    
    // Immediately fetch count when resuming if conditions are met
    if (this.shouldPoll()) {
      this.fetchCount();
    }
    
    console.log('Resumed count polling');
  }

  /**
   * Set dialog open state
   */
  setDialogOpen(isOpen: boolean): void {
    // Track dialog state but do not affect polling
    this.isDialogOpen = isOpen;
  }

  /**
   * Invalidate count cache and fetch immediately
   * Used for immediate updates after user actions
   */
  invalidateCount(businessId?: string): void {
    const targetBusinessId = businessId || this.currentBusinessId;
    
    if (targetBusinessId && this.shouldFetchImmediately()) {
      this.fetchCount(true); // Force fetch even if dialog is open
    }
  }

  /**
   * Get current polling status
   */
  getStatus() {
    return {
      isPolling: this.pollingInterval !== null,
      currentBusinessId: this.currentBusinessId,
      isDialogOpen: this.isDialogOpen,
      isOnline: this.isOnline,
      isPaused: this.isPaused,
      lastCountFetch: this.lastCountFetch,
      retryAttempts: this.retryAttempts.size,
    };
  }

  /**
   * Destroy the polling manager and clean up resources
   */
  destroy(): void {
    this.stopPolling();
    this.cleanupNetworkDetection();
  }

  // Private methods

  /**
   * Determine if polling should occur
   */
  private shouldPoll(): boolean {
    return (
      this.currentBusinessId !== null &&
      this.isOnline &&
      !this.isPaused
    );
  }

  /**
   * Determine if immediate fetch should occur (for user actions)
   */
  private shouldFetchImmediately(): boolean {
    return (
      this.currentBusinessId !== null &&
      this.isOnline
    );
  }

  /**
   * Fetch notification count
   */
  private async fetchCount(force: boolean = false): Promise<void> {
    if (!this.currentBusinessId) return;
    
    // Always fetch regardless of dialog state
    const businessId = this.currentBusinessId;
    const retryKey = `count_${businessId}`;
    
    try {
      console.log(`Fetching count for business: ${businessId}`);
      
      const count = await inAppNotificationService.getUnreadCount(businessId);
      
      // Update timestamp
      this.lastCountFetch = new Date();
      
      // Reset retry attempts on success
      this.retryAttempts.delete(retryKey);
      
      // Call update callback
      if (this.onCountUpdate) {
        this.onCountUpdate(businessId, count);
      }
      
      console.log(`Count fetched successfully: ${count} for business: ${businessId}`);
      
    } catch (error) {
      console.error(`Count fetch failed for business: ${businessId}`, error);
      
      const attempts = this.retryAttempts.get(retryKey) || 0;
      
      if (attempts < this.config.maxRetries) {
        // Schedule retry with exponential backoff
        const delay = this.config.baseDelay * Math.pow(this.config.backoffMultiplier, attempts);
        this.retryAttempts.set(retryKey, attempts + 1);
        
        console.log(`Scheduling retry ${attempts + 1}/${this.config.maxRetries} in ${delay}ms`);
        
        setTimeout(() => {
          if (this.currentBusinessId === businessId) {
            this.fetchCount(force);
          }
        }, delay);
      } else {
        // Max retries reached, call error callback
        this.retryAttempts.delete(retryKey);
        
        if (this.onError) {
          this.onError(businessId, error instanceof Error ? error : new Error('Unknown error'));
        }
        
        console.error(`Max retries reached for business: ${businessId}`);
      }
    }
  }

  /**
   * Set up network connectivity detection
   */
  private setupNetworkDetection(): void {
    // Only set up network detection in browser environment
    if (!isBrowser()) return;
    
    window.addEventListener('online', this.onlineHandler);
    window.addEventListener('offline', this.offlineHandler);
  }

  /**
   * Clean up network connectivity detection
   */
  private cleanupNetworkDetection(): void {
    // Only clean up if in browser environment
    if (!isBrowser()) return;
    
    window.removeEventListener('online', this.onlineHandler);
    window.removeEventListener('offline', this.offlineHandler);
  }

  /**
   * Handle online event
   */
  private handleOnline(): void {
    console.log('Network connection restored');
    this.isOnline = true;
    
    // Clear retry attempts when coming back online
    this.retryAttempts.clear();
    
    // Immediately fetch count if conditions are met
    if (this.shouldPoll()) {
      this.fetchCount();
    }
    
    // Notify callback
    if (this.onNetworkStatusChange) {
      this.onNetworkStatusChange(true);
    }
  }

  /**
   * Handle offline event
   */
  private handleOffline(): void {
    console.log('Network connection lost');
    this.isOnline = false;
    
    // Notify callback
    if (this.onNetworkStatusChange) {
      this.onNetworkStatusChange(false);
    }
  }
}

// Singleton instance for global use - only create if in browser
export const notificationPollingManager = isBrowser() ? new NotificationPollingManager() : null;

// Export types
export type {
  PollingConfig,
  CountUpdateCallback,
  ErrorCallback,
  NetworkStatusCallback,
};