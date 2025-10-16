import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateMaxConcurrentBookingsRequired1759734800000
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // First, set default value of 1 for any NULL values
    await queryRunner.query(
      `UPDATE "businesses" SET "max_concurrent_bookings" = 1 WHERE "max_concurrent_bookings" IS NULL`,
    );

    // Then, set the default for the column and make it NOT NULL
    await queryRunner.query(
      `ALTER TABLE "businesses" ALTER COLUMN "max_concurrent_bookings" SET DEFAULT 1`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ALTER COLUMN "max_concurrent_bookings" SET NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert to nullable with no default
    await queryRunner.query(
      `ALTER TABLE "businesses" ALTER COLUMN "max_concurrent_bookings" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "businesses" ALTER COLUMN "max_concurrent_bookings" DROP DEFAULT`,
    );
  }
}
