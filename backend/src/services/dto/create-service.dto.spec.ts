import { validate } from 'class-validator';
import { CreateServiceDto } from './create-service.dto';
import { ServicePaymentOption } from '../enum/service.enum';

describe('CreateServiceDto', () => {
  it('should validate successfully with PREPAID payment option and price', async () => {
    const dto = new CreateServiceDto();
    dto.name = 'Test Service';
    dto.description = 'Test Description';
    dto.durationMin = 60;
    dto.paymentOption = ServicePaymentOption.PREPAID;
    dto.price = 100.5;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate successfully with POSTPAID payment option and null price', async () => {
    const dto = new CreateServiceDto();
    dto.name = 'Test Service';
    dto.description = 'Test Description';
    dto.durationMin = 60;
    dto.paymentOption = ServicePaymentOption.POSTPAID;
    dto.price = null;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate successfully with no price provided', async () => {
    const dto = new CreateServiceDto();
    dto.name = 'Test Service';
    dto.description = 'Test Description';
    dto.durationMin = 60;
    dto.paymentOption = ServicePaymentOption.POSTPAID;
    // price not set

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail validation when price is negative', async () => {
    const dto = new CreateServiceDto();
    dto.name = 'Test Service';
    dto.description = 'Test Description';
    dto.durationMin = 60;
    dto.paymentOption = ServicePaymentOption.PREPAID;
    dto.price = -10;

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    const priceError = errors.find((error) => error.property === 'price');
    expect(priceError).toBeDefined();
    expect(priceError?.constraints).toHaveProperty('isPositive');
  });

  it('should fail validation when required fields are missing', async () => {
    const dto = new CreateServiceDto();
    // Only set optional fields
    dto.description = 'Test Description';

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);

    const errorProperties = errors.map((error) => error.property);
    expect(errorProperties).toContain('name');
    expect(errorProperties).toContain('durationMin');
    expect(errorProperties).toContain('paymentOption');
  });
});
