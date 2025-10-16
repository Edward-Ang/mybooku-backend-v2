import { Injectable } from '@nestjs/common';

export interface WeekRange {
  startDate: Date;
  endDate: Date;
}

/**
 * WeekFilterService - Backend utility service for current week date calculations and filtering
 * Provides consistent week filtering across all notification operations
 */
@Injectable()
export class WeekFilterService {
  /**
   * Get the current week range (Monday to Sunday)
   */
  getCurrentWeek(): WeekRange {
    const now = new Date();
    const startOfWeek = this.getWeekStart(now);
    const endOfWeek = this.getWeekEnd(now);

    return { startDate: startOfWeek, endDate: endOfWeek };
  }

  /**
   * Get the start of the week (Monday) for a given date
   */
  getWeekStart(date: Date): Date {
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
  getWeekEnd(date: Date): Date {
    const startOfWeek = this.getWeekStart(date);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);
    return endOfWeek;
  }

  /**
   * Check if a date is within the current week
   */
  isInCurrentWeek(date: Date): boolean {
    const { startDate, endDate } = this.getCurrentWeek();
    return date >= startDate && date <= endDate;
  }

  /**
   * Check if a date is within a specific week range
   */
  isInWeekRange(date: Date, weekRange: WeekRange): boolean {
    return date >= weekRange.startDate && date <= weekRange.endDate;
  }

  /**
   * Filter an array of objects with createdAt dates to current week only
   */
  filterCurrentWeekItems<T extends { createdAt: Date }>(items: T[]): T[] {
    return items.filter((item) => this.isInCurrentWeek(item.createdAt));
  }

  /**
   * Filter an array of objects with createdAt dates to a specific week range
   */
  filterWeekRangeItems<T extends { createdAt: Date }>(
    items: T[],
    weekRange: WeekRange,
  ): T[] {
    return items.filter((item) =>
      this.isInWeekRange(item.createdAt, weekRange),
    );
  }

  /**
   * Get the week range for a specific date
   */
  getWeekRangeForDate(date: Date): WeekRange {
    const startOfWeek = this.getWeekStart(date);
    const endOfWeek = this.getWeekEnd(date);

    return { startDate: startOfWeek, endDate: endOfWeek };
  }

  /**
   * Get the previous week range
   */
  getPreviousWeek(): WeekRange {
    const now = new Date();
    const previousWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    return this.getWeekRangeForDate(previousWeek);
  }

  /**
   * Get the next week range
   */
  getNextWeek(): WeekRange {
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    return this.getWeekRangeForDate(nextWeek);
  }

  /**
   * Get days remaining in current week
   */
  getDaysRemainingInWeek(): number {
    const now = new Date();
    const endOfWeek = this.getWeekEnd(now);
    const msPerDay = 24 * 60 * 60 * 1000;

    return Math.ceil((endOfWeek.getTime() - now.getTime()) / msPerDay);
  }

  /**
   * Check if current time is start of a new week (Monday 00:00)
   */
  isStartOfNewWeek(): boolean {
    const now = new Date();
    const weekStart = this.getWeekStart(now);

    // Check if current time is within 1 hour of week start
    const timeDiff = now.getTime() - weekStart.getTime();
    return timeDiff >= 0 && timeDiff < 60 * 60 * 1000; // 1 hour in milliseconds
  }

  /**
   * Get SQL WHERE condition for current week filtering
   */
  getCurrentWeekSqlCondition(columnName: string = 'createdAt'): {
    condition: string;
    parameters: any[];
  } {
    const { startDate, endDate } = this.getCurrentWeek();

    return {
      condition: `${columnName} >= ? AND ${columnName} <= ?`,
      parameters: [startDate, endDate],
    };
  }

  /**
   * Get TypeORM Between condition for current week
   */
  getCurrentWeekBetweenCondition() {
    const { startDate, endDate } = this.getCurrentWeek();
    return { startDate, endDate };
  }
}
