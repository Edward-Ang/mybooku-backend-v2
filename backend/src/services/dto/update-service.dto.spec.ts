import { validate } from 'class-validator';
import { UpdateServiceDto } from './update-service.dto';
import { ServicePaymentOption } from '../enum/service.enum';

describe('UpdateServiceDto', () => {
  it('should validate successfully with PREPAID payment option and price', async () => {
    const dto = new UpdateServiceDto();
    dto.name = 'Updated Service';
    dto.paymentOption = ServicePaymentOption.PREPAID;
    dto.price = 150.75;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate successfully with POSTPAID payment option and null price', async () => {
    const dto = new UpdateServiceDto();
    dto.name = 'Updated Service';
    dto.paymentOption = ServicePaymentOption.POSTPAID;
    dto.price = null;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate successfully with only payment option update', async () => {
    const dto = new UpdateServiceDto();
    dto.paymentOption = ServicePaymentOption.PREPAID;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail validation when price is negative', async () => {
    const dto = new UpdateServiceDto();
    dto.price = -50;

    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
    const priceError = errors.find((error) => error.property === 'price');
    expect(priceError).toBeDefined();
    expect(priceError?.constraints).toHaveProperty('isPositive');
  });

  it('should validate successfully when updating isActive status', async () => {
    const dto = new UpdateServiceDto();
    dto.isActive = false;

    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
