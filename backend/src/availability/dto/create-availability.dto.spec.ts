import 'reflect-metadata';
import { validate } from 'class-validator';
import { CreateAvailabilityDto } from './create-availability.dto';

describe('CreateAvailabilityDto', () => {
  it('should validate a closed day without time requirements', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 0;
    dto.isClosed = true;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should require open and close times for open days', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 1;
    dto.isClosed = false;

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);

    const errorMessages = errors.flatMap((error) =>
      Object.values(error.constraints || {}),
    );
    expect(errorMessages).toContain('Open time is required when not closed');
    expect(errorMessages).toContain('Close time is required when not closed');
  });

  it('should validate correct open day with times', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 1;
    dto.isClosed = false;
    dto.openTime = '09:00';
    dto.closeTime = '17:00';

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should reject invalid time format', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 1;
    dto.isClosed = false;
    dto.openTime = '9:00'; // Invalid format
    dto.closeTime = '17:00';

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject invalid day of week', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 8; // Invalid day
    dto.isClosed = true;

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject when close time is before open time', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 1;
    dto.isClosed = false;
    dto.openTime = '17:00';
    dto.closeTime = '09:00'; // Close before open

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);

    const errorMessages = errors.flatMap((error) =>
      Object.values(error.constraints || {}),
    );
    expect(errorMessages).toContain('Close time must be after open time');
  });

  it('should accept when close time is after open time', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 1;
    dto.isClosed = false;
    dto.openTime = '09:00';
    dto.closeTime = '17:00';

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should accept same day with different valid times', async () => {
    const dto = new CreateAvailabilityDto();
    dto.dayOfWeek = 2;
    dto.isClosed = false;
    dto.openTime = '08:30';
    dto.closeTime = '18:45';

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
