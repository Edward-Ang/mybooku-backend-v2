import { validate } from 'class-validator';
import { IsValidTimeZone } from '../timezone-validation.decorator';

class TestDto {
  @IsValidTimeZone()
  timeZone?: string;
}

describe('IsValidTimeZone Decorator', () => {
  it('should pass validation for valid timezones', async () => {
    const validTimeZones = [
      'America/New_York',
      'Europe/London',
      'Asia/Tokyo',
      'UTC',
      'America/Los_Angeles',
      'Australia/Sydney',
    ];

    for (const timeZone of validTimeZones) {
      const dto = new TestDto();
      dto.timeZone = timeZone;

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    }
  });

  it('should fail validation for invalid timezones', async () => {
    const invalidTimeZones = [
      'Invalid/Timezone',
      'NotATimezone',
      'America/FakeCity',
      'Europe/NonExistent',
    ];

    for (const timeZone of invalidTimeZones) {
      const dto = new TestDto();
      dto.timeZone = timeZone;

      const errors = await validate(dto);
      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].constraints?.isValidTimeZone).toContain(
        'must be a valid timezone',
      );
    }
  });

  it('should pass validation for undefined/null values (optional field)', async () => {
    const dto = new TestDto();
    dto.timeZone = undefined;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);

    const dto2 = new TestDto();
    dto2.timeZone = null as any;

    const errors2 = await validate(dto2);
    expect(errors2).toHaveLength(0);
  });

  it('should fail validation for empty string', async () => {
    const dto = new TestDto();
    dto.timeZone = '';

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].constraints?.isValidTimeZone).toContain(
      'must be a valid timezone',
    );
  });
});
