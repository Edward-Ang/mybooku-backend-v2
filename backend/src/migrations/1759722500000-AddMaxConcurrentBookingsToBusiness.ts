import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMaxConcurrentBookingsToBusiness1759722500000
  implements MigrationInterface
{
  name = 'AddMaxConcurrentBookingsToBusiness1759722500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "businesses" ADD COLUMN IF NOT EXISTS "max_concurrent_bookings" integer`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "businesses" DROP COLUMN "max_concurrent_bookings"`,
    );
  }
}
