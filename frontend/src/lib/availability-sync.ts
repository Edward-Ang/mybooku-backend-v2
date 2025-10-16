import { 
  getBusinessWithAvailability, 
  updateBusinessWithAvailability,
  ApiError,
  NetworkError,
  AvailabilityValidationError 
} from './api';
import { WeeklyAvailability } from '@/components/business/business-availability';

export interface SyncOptions {
  retryAttempts?: number;
  retryDelay?: number;
  onProgress?: (status: SyncStatus) => void;
  onConflict?: (localData: any, serverData: any) => 'local' | 'server' | 'merge';
}

export interface SyncStatus {
  phase: 'fetching' | 'comparing' | 'updating' | 'complete' | 'error';
  message: string;
  progress?: number;
}

export interface SyncResult {
  success: boolean;
  conflicts: Array<{
    field: string;
    localValue: any;
    serverValue: any;
    resolution: 'local' | 'server' | 'merge';
  }>;
  error?: Error;
  finalData?: any;
}

/**
 * Synchronizes availability data between frontend and backend
 * Handles conflicts, retries, and ensures data consistency
 */
export class AvailabilitySync {
  private businessId: string;
  private options: SyncOptions;

  constructor(businessId: string, options: SyncOptions = {}) {
    this.businessId = businessId;
    this.options = {
      retryAttempts: 3,
      retryDelay: 1000,
      ...options
    };
  }

  /**
   * Synchronizes local availability data with server
   */
  async sync(localAvailability: WeeklyAvailability): Promise<SyncResult> {
    const result: SyncResult = {
      success: false,
      conflicts: []
    };

    try {
      // Phase 1: Fetch current server data
      this.updateProgress('fetching', 'Fetching current server data...', 10);
      const serverBusiness = await this.fetchWithRetry();
      
      if (!serverBusiness.availability) {
        // No server data, push local data
        return await this.pushLocalData(localAvailability);
      }

      // Phase 2: Compare data and detect conflicts
      this.updateProgress('comparing', 'Comparing local and server data...', 30);
      const conflicts = this.detectConflicts(localAvailability, serverBusiness.availability);
      
      if (conflicts.length === 0) {
        // No conflicts, data is in sync
        this.updateProgress('complete', 'Data is already synchronized', 100);
        result.success = true;
        result.finalData = localAvailability;
        return result;
      }

      // Phase 3: Resolve conflicts
      const resolvedData = await this.resolveConflicts(
        localAvailability, 
        serverBusiness.availability, 
        conflicts
      );
      
      result.conflicts = conflicts;

      // Phase 4: Update server with resolved data
      this.updateProgress('updating', 'Updating server with resolved data...', 70);
      const updatedBusiness = await this.updateWithRetry(resolvedData);
      
      this.updateProgress('complete', 'Synchronization complete', 100);
      result.success = true;
      result.finalData = resolvedData;
      
      return result;
    } catch (error) {
      this.updateProgress('error', `Synchronization failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 0);
      result.error = error instanceof Error ? error : new Error('Unknown error');
      return result;
    }
  }

  /**
   * Pushes local data to server (when no server data exists)
   */
  private async pushLocalData(localAvailability: WeeklyAvailability): Promise<SyncResult> {
    try {
      this.updateProgress('updating', 'Pushing local data to server...', 50);
      
      // Convert to API format
      const apiData = this.weeklyAvailabilityToApiFormat(localAvailability);
      await this.updateWithRetry(apiData);
      
      this.updateProgress('complete', 'Local data pushed to server', 100);
      return {
        success: true,
        conflicts: [],
        finalData: localAvailability
      };
    } catch (error) {
      return {
        success: false,
        conflicts: [],
        error: error instanceof Error ? error : new Error('Failed to push local data')
      };
    }
  }

  /**
   * Detects conflicts between local and server data
   */
  private detectConflicts(
    localData: WeeklyAvailability, 
    serverData: Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>
  ) {
    const conflicts: Array<{
      field: string;
      localValue: any;
      serverValue: any;
      resolution: 'local' | 'server' | 'merge';
    }> = [];

    // Convert server data to comparable format
    const serverWeekly = this.apiFormatToWeeklyAvailability(serverData);

    // Compare each day
    for (let day = 0; day < 7; day++) {
      const localDay = localData[day];
      const serverDay = serverWeekly[day];

      if (!localDay || !serverDay) continue;

      // Check if day availability differs
      if (localDay.isOpen !== serverDay.isOpen) {
        conflicts.push({
          field: `day${day}.isOpen`,
          localValue: localDay.isOpen,
          serverValue: serverDay.isOpen,
          resolution: 'local' // Default to local
        });
      }

      // Check times if both are open
      if (localDay.isOpen && serverDay.isOpen) {
        if (localDay.openTime !== serverDay.openTime) {
          conflicts.push({
            field: `day${day}.openTime`,
            localValue: localDay.openTime,
            serverValue: serverDay.openTime,
            resolution: 'local'
          });
        }

        if (localDay.closeTime !== serverDay.closeTime) {
          conflicts.push({
            field: `day${day}.closeTime`,
            localValue: localDay.closeTime,
            serverValue: serverDay.closeTime,
            resolution: 'local'
          });
        }
      }
    }

    return conflicts;
  }

  /**
   * Resolves conflicts based on resolution strategy
   */
  private async resolveConflicts(
    localData: WeeklyAvailability,
    serverData: Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>,
    conflicts: Array<{ field: string; localValue: any; serverValue: any; resolution: 'local' | 'server' | 'merge' }>
  ): Promise<Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>> {
    
    // If conflict resolution callback is provided, use it
    if (this.options.onConflict) {
      const resolution = this.options.onConflict(localData, serverData);
      
      if (resolution === 'server') {
        return serverData;
      } else if (resolution === 'local') {
        return this.weeklyAvailabilityToApiFormat(localData);
      }
      // For 'merge', continue with default merge logic below
    }

    // Default merge strategy: prefer local changes
    const resolvedData = { ...localData };
    
    // Apply conflict resolutions
    conflicts.forEach(conflict => {
      if (conflict.resolution === 'server') {
        const [dayStr, field] = conflict.field.split('.');
        const day = parseInt(dayStr.replace('day', ''));
        
        if (resolvedData[day]) {
          if (field === 'isOpen') {
            resolvedData[day].isOpen = conflict.serverValue;
          } else if (field === 'openTime') {
            resolvedData[day].openTime = conflict.serverValue;
          } else if (field === 'closeTime') {
            resolvedData[day].closeTime = conflict.serverValue;
          }
        }
      }
    });

    return this.weeklyAvailabilityToApiFormat(resolvedData);
  }

  /**
   * Fetches data with retry logic
   */
  private async fetchWithRetry(): Promise<any> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt < (this.options.retryAttempts || 3); attempt++) {
      try {
        return await getBusinessWithAvailability(this.businessId);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Fetch failed');
        
        if (error instanceof NetworkError && attempt < (this.options.retryAttempts || 3) - 1) {
          await this.delay((this.options.retryDelay || 1000) * Math.pow(2, attempt));
          continue;
        }
        
        throw error;
      }
    }
    
    throw lastError || new Error('Max retry attempts reached');
  }

  /**
   * Updates data with retry logic
   */
  private async updateWithRetry(data: Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>): Promise<any> {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt < (this.options.retryAttempts || 3); attempt++) {
      try {
        return await updateBusinessWithAvailability(this.businessId, { availability: data });
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Update failed');
        
        if (error instanceof NetworkError && attempt < (this.options.retryAttempts || 3) - 1) {
          await this.delay((this.options.retryDelay || 1000) * Math.pow(2, attempt));
          continue;
        }
        
        throw error;
      }
    }
    
    throw lastError || new Error('Max retry attempts reached');
  }

  /**
   * Updates progress if callback is provided
   */
  private updateProgress(phase: SyncStatus['phase'], message: string, progress?: number) {
    if (this.options.onProgress) {
      this.options.onProgress({ phase, message, progress });
    }
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Convert WeeklyAvailability to API format
   */
  private weeklyAvailabilityToApiFormat(availability: WeeklyAvailability): Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }> {
    return Object.entries(availability).map(([day, dayAvailability]) => ({
      dayOfWeek: parseInt(day),
      isClosed: !dayAvailability.isOpen,
      openTime: dayAvailability.isOpen ? dayAvailability.openTime : null,
      closeTime: dayAvailability.isOpen ? dayAvailability.closeTime : null,
    }));
  }

  /**
   * Convert API format to WeeklyAvailability
   */
  private apiFormatToWeeklyAvailability(apiData: Array<{ dayOfWeek: number; isClosed: boolean; openTime?: string | null; closeTime?: string | null; }>): WeeklyAvailability {
    const weekly: WeeklyAvailability = {};
    
    // Initialize all days
    for (let i = 0; i < 7; i++) {
      weekly[i] = { isOpen: false, openTime: '', closeTime: '' };
    }
    
    // Fill with API data
    apiData.forEach(day => {
      weekly[day.dayOfWeek] = {
        isOpen: !day.isClosed,
        openTime: day.openTime || '',
        closeTime: day.closeTime || '',
      };
    });
    
    return weekly;
  }
}

/**
 * Utility function to create a sync instance
 */
export function createAvailabilitySync(businessId: string, options?: SyncOptions): AvailabilitySync {
  return new AvailabilitySync(businessId, options);
}

/**
 * Quick sync function for simple use cases
 */
export async function syncAvailability(
  businessId: string, 
  localData: WeeklyAvailability,
  options?: SyncOptions
): Promise<SyncResult> {
  const sync = new AvailabilitySync(businessId, options);
  return await sync.sync(localData);
}