import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTimezoneFieldsToBookings1735400000000
  implements MigrationInterface
{
  name = 'AddTimezoneFieldsToBookings1735400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Check if user_time_zone column exists before adding it
    const userTimeZoneColumnExists = await queryRunner.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'bookings' AND column_name = 'user_time_zone'
    `);

    // Check if business_time_zone column exists before adding it
    const businessTimeZoneColumnExists = await queryRunner.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'bookings' AND column_name = 'business_time_zone'
    `);

    // Add columns only if they don't exist
    if (
      userTimeZoneColumnExists.length === 0 &&
      businessTimeZoneColumnExists.length === 0
    ) {
      await queryRunner.query(`
        ALTER TABLE "bookings" 
        ADD COLUMN "user_time_zone" text,
        ADD COLUMN "business_time_zone" text
      `);
    } else {
      // Add columns individually if needed
      if (userTimeZoneColumnExists.length === 0) {
        await queryRunner.query(`
          ALTER TABLE "bookings" 
          ADD COLUMN "user_time_zone" text
        `);
      }

      if (businessTimeZoneColumnExists.length === 0) {
        await queryRunner.query(`
          ALTER TABLE "bookings" 
          ADD COLUMN "business_time_zone" text
        `);
      }
    }

    // Update existing bookings with business timezone from business table
    await queryRunner.query(`
      UPDATE "bookings" 
      SET "business_time_zone" = "businesses"."time_zone"
      FROM "businesses"
      WHERE "bookings"."business_id" = "businesses"."id"
      AND "businesses"."time_zone" IS NOT NULL
      AND "bookings"."business_time_zone" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "bookings" 
      DROP COLUMN "user_time_zone",
      DROP COLUMN "business_time_zone"
    `);
  }
}
