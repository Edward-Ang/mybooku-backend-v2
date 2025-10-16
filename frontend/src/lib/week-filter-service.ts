/**
 * WeekFilterService - Utility service for current week date calculations and filtering
 * Provides consistent week filtering across all notification operations
 */

export interface WeekRange {
  startDate: Date;
  endDate: Date;
}

export class WeekFilterService {
  /**
   * Get the current week range (Monday to Sunday)
   */
  static getCurrentWeek(): WeekRange {
    const now = new Date();
    const startOfWeek = this.getWeekStart(now);
    const endOfWeek = this.getWeekEnd(now);
    
    return { startDate: startOfWeek, endDate: endOfWeek };
  }
  
  /**
   * Get the start of the week (Monday) for a given date
   */
  static getWeekStart(date: Date): Date {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
    const weekStart = new Date(d.setDate(diff));
    weekStart.setHours(0, 0, 0, 0);
    return weekStart;
  }
  
  /**
   * Get the end of the week (Sunday) for a given date
   */
  static getWeekEnd(date: Date): Date {
    const startOfWeek = this.getWeekStart(date);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);
    return endOfWeek;
  }
  
  /**
   * Check if a date is within the current week
   */
  static isInCurrentWeek(date: Date): boolean {
    const { startDate, endDate } = this.getCurrentWeek();
    return date >= startDate && date <= endDate;
  }
  
  /**
   * Check if a date is within a specific week range
   */
  static isInWeekRange(date: Date, weekRange: WeekRange): boolean {
    return date >= weekRange.startDate && date <= weekRange.endDate;
  }
  
  /**
   * Filter an array of objects with createdAt dates to current week only
   */
  static filterCurrentWeekItems<T extends { createdAt: string | Date }>(items: T[]): T[] {
    return items.filter(item => {
      const createdAt = typeof item.createdAt === 'string' 
        ? new Date(item.createdAt) 
        : item.createdAt;
      return this.isInCurrentWeek(createdAt);
    });
  }
  
  /**
   * Filter an array of objects with createdAt dates to a specific week range
   */
  static filterWeekRangeItems<T extends { createdAt: string | Date }>(
    items: T[], 
    weekRange: WeekRange
  ): T[] {
    return items.filter(item => {
      const createdAt = typeof item.createdAt === 'string' 
        ? new Date(item.createdAt) 
        : item.createdAt;
      return this.isInWeekRange(createdAt, weekRange);
    });
  }
  
  /**
   * Get the week range for a specific date
   */
  static getWeekRangeForDate(date: Date): WeekRange {
    const startOfWeek = this.getWeekStart(date);
    const endOfWeek = this.getWeekEnd(date);
    
    return { startDate: startOfWeek, endDate: endOfWeek };
  }
  
  /**
   * Get the previous week range
   */
  static getPreviousWeek(): WeekRange {
    const now = new Date();
    const previousWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return this.getWeekRangeForDate(previousWeek);
  }
  
  /**
   * Get the next week range
   */
  static getNextWeek(): WeekRange {
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return this.getWeekRangeForDate(nextWeek);
  }
  
  /**
   * Format week range for display
   */
  static formatWeekRange(weekRange: WeekRange): string {
    const options: Intl.DateTimeFormatOptions = { 
      month: 'short', 
      day: 'numeric' 
    };
    
    const startFormatted = weekRange.startDate.toLocaleDateString('en-US', options);
    const endFormatted = weekRange.endDate.toLocaleDateString('en-US', options);
    
    return `${startFormatted} - ${endFormatted}`;
  }
  
  /**
   * Get days remaining in current week
   */
  static getDaysRemainingInWeek(): number {
    const now = new Date();
    const endOfWeek = this.getWeekEnd(now);
    const msPerDay = 24 * 60 * 60 * 1000;
    
    return Math.ceil((endOfWeek.getTime() - now.getTime()) / msPerDay);
  }
  
  /**
   * Check if current time is start of a new week (Monday 00:00)
   */
  static isStartOfNewWeek(): boolean {
    const now = new Date();
    const weekStart = this.getWeekStart(now);
    
    // Check if current time is within 1 hour of week start
    const timeDiff = now.getTime() - weekStart.getTime();
    return timeDiff >= 0 && timeDiff < 60 * 60 * 1000; // 1 hour in milliseconds
  }

  /**
   * Filter notifications to current week only
   * Compatible with InAppNotification interface
   */
  static filterCurrentWeekNotifications<T extends { createdAt: string | Date | number }>(notifications: T[]): T[] {
    return notifications.filter(notification => {
      let createdAt: Date;
      
      if (typeof notification.createdAt === 'string') {
        createdAt = new Date(notification.createdAt);
      } else if (typeof notification.createdAt === 'number') {
        createdAt = new Date(notification.createdAt);
      } else {
        createdAt = notification.createdAt;
      }
      
      return this.isInCurrentWeek(createdAt);
    });
  }

  /**
   * Get formatted week range string for display
   */
  static getWeekRangeString(weekRange: WeekRange): string {
    const now = new Date();
    const currentWeek = this.getCurrentWeek();
    
    // Check if it's the current week
    if (weekRange.startDate.getTime() === currentWeek.startDate.getTime()) {
      return 'This week';
    }
    
    // Check if it's last week
    const lastWeek = this.getPreviousWeek();
    if (weekRange.startDate.getTime() === lastWeek.startDate.getTime()) {
      return 'Last week';
    }
    
    // Check if it's next week
    const nextWeek = this.getNextWeek();
    if (weekRange.startDate.getTime() === nextWeek.startDate.getTime()) {
      return 'Next week';
    }
    
    // Otherwise, format the date range
    return this.formatWeekRange(weekRange);
  }

  /**
   * Check if a timestamp is within the current week
   */
  static isTimestampInCurrentWeek(timestamp: number): boolean {
    const date = new Date(timestamp);
    return this.isInCurrentWeek(date);
  }
}