import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToClass } from 'class-transformer';
import { CreateBusinessWithAvailabilityDto } from './create-business-with-availability.dto';

describe('CreateBusinessWithAvailabilityDto', () => {
  const validBusinessData = {
    name: 'Test Business',
    description: 'A test business description',
    phone: '+1234567890',
    email: 'test@business.com',
    address: '123 Test Street, Test City',
    country: 'US',
    currency: 'USD',
    timeZone: 'America/New_York',
  };

  it('should validate business without availability', async () => {
    const dto = plainToClass(
      CreateBusinessWithAvailabilityDto,
      validBusinessData,
    );
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate business with valid availability', async () => {
    const data = {
      ...validBusinessData,
      availability: [
        {
          dayOfWeek: 1,
          isClosed: false,
          openTime: '09:00',
          closeTime: '17:00',
        },
        {
          dayOfWeek: 2,
          isClosed: false,
          openTime: '09:00',
          closeTime: '17:00',
        },
        { dayOfWeek: 0, isClosed: true },
      ],
    };

    const dto = plainToClass(CreateBusinessWithAvailabilityDto, data);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should reject duplicate days in availability', async () => {
    const data = {
      ...validBusinessData,
      availability: [
        {
          dayOfWeek: 1,
          isClosed: false,
          openTime: '09:00',
          closeTime: '17:00',
        },
        { dayOfWeek: 1, isClosed: true }, // Duplicate day
      ],
    };

    const dto = plainToClass(CreateBusinessWithAvailabilityDto, data);
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject availability with all days closed', async () => {
    const data = {
      ...validBusinessData,
      availability: [
        { dayOfWeek: 0, isClosed: true },
        { dayOfWeek: 1, isClosed: true },
        { dayOfWeek: 2, isClosed: true },
      ],
    };

    const dto = plainToClass(CreateBusinessWithAvailabilityDto, data);
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should reject more than 7 availability entries', async () => {
    const data = {
      ...validBusinessData,
      availability: Array.from({ length: 8 }, (_, i) => ({
        dayOfWeek: i % 7,
        isClosed: true,
      })),
    };

    const dto = plainToClass(CreateBusinessWithAvailabilityDto, data);
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should validate availability with mixed open and closed days', async () => {
    const data = {
      ...validBusinessData,
      availability: [
        { dayOfWeek: 0, isClosed: true }, // Sunday closed
        {
          dayOfWeek: 1,
          isClosed: false,
          openTime: '09:00',
          closeTime: '17:00',
        }, // Monday open
        {
          dayOfWeek: 2,
          isClosed: false,
          openTime: '08:30',
          closeTime: '18:00',
        }, // Tuesday open
        { dayOfWeek: 6, isClosed: true }, // Saturday closed
      ],
    };

    const dto = plainToClass(CreateBusinessWithAvailabilityDto, data);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should reject availability with invalid time ranges', async () => {
    const data = {
      ...validBusinessData,
      availability: [
        {
          dayOfWeek: 1,
          isClosed: false,
          openTime: '17:00',
          closeTime: '09:00',
        }, // Invalid range
      ],
    };

    const dto = plainToClass(CreateBusinessWithAvailabilityDto, data);
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('should accept empty availability array', async () => {
    const data = {
      ...validBusinessData,
      availability: [],
    };

    const dto = plainToClass(CreateBusinessWithAvailabilityDto, data);
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
