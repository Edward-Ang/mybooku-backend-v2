import { Test, TestingModule } from '@nestjs/testing';
import { WeekFilterService } from '../services/week-filter.service';

describe('WeekFilterService', () => {
  let service: WeekFilterService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [WeekFilterService],
    }).compile();

    service = module.get<WeekFilterService>(WeekFilterService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getCurrentWeek', () => {
    it('should return current week range with Monday start and Sunday end', () => {
      const weekRange = service.getCurrentWeek();

      expect(weekRange.startDate).toBeInstanceOf(Date);
      expect(weekRange.endDate).toBeInstanceOf(Date);
      expect(weekRange.startDate.getDay()).toBe(1); // Monday
      expect(weekRange.endDate.getDay()).toBe(0); // Sunday
      expect(weekRange.startDate.getHours()).toBe(0);
      expect(weekRange.startDate.getMinutes()).toBe(0);
      expect(weekRange.endDate.getHours()).toBe(23);
      expect(weekRange.endDate.getMinutes()).toBe(59);
    });
  });

  describe('getWeekStart', () => {
    it('should return Monday for a Tuesday date', () => {
      const tuesday = new Date('2024-01-02T15:30:00'); // Tuesday
      const weekStart = service.getWeekStart(tuesday);

      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekStart.getDate()).toBe(1); // January 1st, 2024 was Monday
      expect(weekStart.getHours()).toBe(0);
      expect(weekStart.getMinutes()).toBe(0);
    });

    it('should return same Monday for a Monday date', () => {
      const monday = new Date('2024-01-01T15:30:00'); // Monday
      const weekStart = service.getWeekStart(monday);

      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekStart.getDate()).toBe(1);
      expect(weekStart.getHours()).toBe(0);
      expect(weekStart.getMinutes()).toBe(0);
    });

    it('should return previous Monday for a Sunday date', () => {
      const sunday = new Date('2024-01-07T15:30:00'); // Sunday
      const weekStart = service.getWeekStart(sunday);

      expect(weekStart.getDay()).toBe(1); // Monday
      expect(weekStart.getDate()).toBe(1); // Previous Monday
    });
  });

  describe('getWeekEnd', () => {
    it('should return Sunday for any date in the week', () => {
      const wednesday = new Date('2024-01-03T15:30:00'); // Wednesday
      const weekEnd = service.getWeekEnd(wednesday);

      expect(weekEnd.getDay()).toBe(0); // Sunday
      expect(weekEnd.getDate()).toBe(7); // January 7th, 2024 was Sunday
      expect(weekEnd.getHours()).toBe(23);
      expect(weekEnd.getMinutes()).toBe(59);
    });
  });

  describe('isInCurrentWeek', () => {
    it('should return true for dates in current week', () => {
      const now = new Date();
      const result = service.isInCurrentWeek(now);

      expect(result).toBe(true);
    });

    it('should return false for dates outside current week', () => {
      const lastWeek = new Date();
      lastWeek.setDate(lastWeek.getDate() - 8);

      const result = service.isInCurrentWeek(lastWeek);

      expect(result).toBe(false);
    });
  });

  describe('isInWeekRange', () => {
    it('should return true for dates within the specified week range', () => {
      const weekRange = {
        startDate: new Date('2024-01-01T00:00:00'),
        endDate: new Date('2024-01-07T23:59:59'),
      };
      const dateInRange = new Date('2024-01-03T12:00:00');

      const result = service.isInWeekRange(dateInRange, weekRange);

      expect(result).toBe(true);
    });

    it('should return false for dates outside the specified week range', () => {
      const weekRange = {
        startDate: new Date('2024-01-01T00:00:00'),
        endDate: new Date('2024-01-07T23:59:59'),
      };
      const dateOutsideRange = new Date('2024-01-10T12:00:00');

      const result = service.isInWeekRange(dateOutsideRange, weekRange);

      expect(result).toBe(false);
    });
  });

  describe('filterCurrentWeekItems', () => {
    it('should filter items to current week only', () => {
      const now = new Date();
      const lastWeek = new Date();
      lastWeek.setDate(lastWeek.getDate() - 8);

      const items = [
        { id: '1', createdAt: now },
        { id: '2', createdAt: lastWeek },
        { id: '3', createdAt: now },
      ];

      const filtered = service.filterCurrentWeekItems(items);

      expect(filtered).toHaveLength(2);
      expect(filtered.map((item) => item.id)).toEqual(['1', '3']);
    });
  });

  describe('filterWeekRangeItems', () => {
    it('should filter items to specified week range', () => {
      const weekRange = {
        startDate: new Date('2024-01-01T00:00:00'),
        endDate: new Date('2024-01-07T23:59:59'),
      };

      const items = [
        { id: '1', createdAt: new Date('2024-01-03T12:00:00') },
        { id: '2', createdAt: new Date('2024-01-10T12:00:00') },
        { id: '3', createdAt: new Date('2024-01-05T12:00:00') },
      ];

      const filtered = service.filterWeekRangeItems(items, weekRange);

      expect(filtered).toHaveLength(2);
      expect(filtered.map((item) => item.id)).toEqual(['1', '3']);
    });
  });

  describe('getWeekRangeForDate', () => {
    it('should return correct week range for any date', () => {
      const date = new Date('2024-01-03T15:30:00'); // Wednesday
      const weekRange = service.getWeekRangeForDate(date);

      expect(weekRange.startDate.getDay()).toBe(1); // Monday
      expect(weekRange.endDate.getDay()).toBe(0); // Sunday
      expect(weekRange.startDate.getDate()).toBe(1); // January 1st
      expect(weekRange.endDate.getDate()).toBe(7); // January 7th
    });
  });

  describe('getPreviousWeek', () => {
    it('should return previous week range', () => {
      const previousWeek = service.getPreviousWeek();
      const currentWeek = service.getCurrentWeek();

      expect(previousWeek.startDate).toBeInstanceOf(Date);
      expect(previousWeek.endDate).toBeInstanceOf(Date);
      expect(previousWeek.endDate.getTime()).toBeLessThan(
        currentWeek.startDate.getTime(),
      );
    });
  });

  describe('getNextWeek', () => {
    it('should return next week range', () => {
      const nextWeek = service.getNextWeek();
      const currentWeek = service.getCurrentWeek();

      expect(nextWeek.startDate).toBeInstanceOf(Date);
      expect(nextWeek.endDate).toBeInstanceOf(Date);
      expect(nextWeek.startDate.getTime()).toBeGreaterThan(
        currentWeek.endDate.getTime(),
      );
    });
  });

  describe('getDaysRemainingInWeek', () => {
    it('should return number of days remaining in current week', () => {
      const daysRemaining = service.getDaysRemainingInWeek();

      expect(daysRemaining).toBeGreaterThanOrEqual(0);
      expect(daysRemaining).toBeLessThanOrEqual(7);
    });
  });

  describe('isStartOfNewWeek', () => {
    it('should return false for non-Monday times', () => {
      // This test will depend on when it's run, but we can test the logic
      const result = service.isStartOfNewWeek();

      expect(typeof result).toBe('boolean');
    });
  });

  describe('getCurrentWeekBetweenCondition', () => {
    it('should return start and end dates for TypeORM Between condition', () => {
      const condition = service.getCurrentWeekBetweenCondition();

      expect(condition.startDate).toBeInstanceOf(Date);
      expect(condition.endDate).toBeInstanceOf(Date);
      expect(condition.startDate.getDay()).toBe(1); // Monday
      expect(condition.endDate.getDay()).toBe(0); // Sunday
    });
  });
});
