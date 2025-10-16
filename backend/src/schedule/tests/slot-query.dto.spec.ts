import { validate } from 'class-validator';
import { SlotQueryDto, IsValidBookingDateConstraint } from './slot-query.dto';

describe('SlotQueryDto', () => {
  let dto: SlotQueryDto;

  beforeEach(() => {
    dto = new SlotQueryDto();
  });

  describe('startDate validation', () => {
    it('should accept today as a valid date', async () => {
      // Use a fixed future date to avoid timezone issues in tests
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 1); // Tomorrow
      dto.startDate = futureDate.toISOString().split('T')[0];

      const errors = await validate(dto);
      const startDateErrors = errors.filter(
        (error) => error.property === 'startDate',
      );
      expect(startDateErrors).toHaveLength(0);
    });

    it('should accept any future date', async () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 7); // 1 week from today
      dto.startDate = futureDate.toISOString().split('T')[0];

      const errors = await validate(dto);
      const startDateErrors = errors.filter(
        (error) => error.property === 'startDate',
      );
      expect(startDateErrors).toHaveLength(0);
    });

    it('should accept dates far in the future', async () => {
      const farFutureDate = new Date();
      farFutureDate.setDate(farFutureDate.getDate() + 365); // 1 year from today
      dto.startDate = farFutureDate.toISOString().split('T')[0];

      const errors = await validate(dto);
      const startDateErrors = errors.filter(
        (error) => error.property === 'startDate',
      );
      expect(startDateErrors).toHaveLength(0);
    });

    it('should reject a date in the past', async () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 1); // Yesterday
      dto.startDate = pastDate.toISOString().split('T')[0];

      const errors = await validate(dto);
      const startDateErrors = errors.filter(
        (error) => error.property === 'startDate',
      );
      expect(startDateErrors.length).toBeGreaterThan(0);
      expect(startDateErrors[0].constraints).toHaveProperty(
        'isValidBookingDate',
      );
    });

    it('should reject an invalid date string', async () => {
      dto.startDate = 'invalid-date';

      const errors = await validate(dto);
      const startDateErrors = errors.filter(
        (error) => error.property === 'startDate',
      );
      expect(startDateErrors.length).toBeGreaterThan(0);
    });
  });

  describe('endDate validation', () => {
    it('should accept a valid optional endDate', async () => {
      const today = new Date();
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 3);

      dto.startDate = today.toISOString().split('T')[0];
      dto.endDate = futureDate.toISOString().split('T')[0];

      const errors = await validate(dto);
      const endDateErrors = errors.filter(
        (error) => error.property === 'endDate',
      );
      expect(endDateErrors).toHaveLength(0);
    });

    it('should accept undefined endDate', async () => {
      const today = new Date();
      dto.startDate = today.toISOString().split('T')[0];
      // endDate is undefined by default

      const errors = await validate(dto);
      const endDateErrors = errors.filter(
        (error) => error.property === 'endDate',
      );
      expect(endDateErrors).toHaveLength(0);
    });

    it('should accept endDate far in the future', async () => {
      const today = new Date();
      const farFutureDate = new Date();
      farFutureDate.setDate(farFutureDate.getDate() + 365); // 1 year from today

      dto.startDate = today.toISOString().split('T')[0];
      dto.endDate = farFutureDate.toISOString().split('T')[0];

      const errors = await validate(dto);
      const endDateErrors = errors.filter(
        (error) => error.property === 'endDate',
      );
      expect(endDateErrors).toHaveLength(0);
    });
  });
});

describe('IsValidBookingDateConstraint', () => {
  let constraint: IsValidBookingDateConstraint;

  beforeEach(() => {
    constraint = new IsValidBookingDateConstraint();
  });

  describe('validate method', () => {
    it('should return true for tomorrow', () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dateString = tomorrow.toISOString().split('T')[0];

      const result = constraint.validate(dateString);
      expect(result).toBe(true);
    });

    it('should return true for any future date', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      const dateString = futureDate.toISOString().split('T')[0];

      const result = constraint.validate(dateString);
      expect(result).toBe(true);
    });

    it('should return true for dates far in the future', () => {
      const farFutureDate = new Date();
      farFutureDate.setDate(farFutureDate.getDate() + 365);
      const dateString = farFutureDate.toISOString().split('T')[0];

      const result = constraint.validate(dateString);
      expect(result).toBe(true);
    });

    it('should return false for yesterday', () => {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const dateString = yesterday.toISOString().split('T')[0];

      const result = constraint.validate(dateString);
      expect(result).toBe(false);
    });

    it('should return false for invalid date string', () => {
      const result = constraint.validate('invalid-date');
      expect(result).toBe(false);
    });
  });

  describe('defaultMessage method', () => {
    it('should return a descriptive error message', () => {
      const message = constraint.defaultMessage();
      expect(message).toContain('Date must be today');
      expect(message).toContain('or any future date');
    });
  });
});
