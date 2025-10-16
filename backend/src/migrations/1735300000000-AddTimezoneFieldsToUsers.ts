import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTimezoneFieldsToUsers1735300000000
  implements MigrationInterface
{
  name = 'AddTimezoneFieldsToUsers1735300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Check if time_zone column exists before adding it
    const timeZoneColumnExists = await queryRunner.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'time_zone'
    `);

    if (timeZoneColumnExists.length === 0) {
      // Add timezone field to users table
      await queryRunner.query(`
        ALTER TABLE "users" 
        ADD COLUMN "time_zone" text
      `);
    }

    // Check if time_zone_auto_detect column exists before adding it
    const autoDetectColumnExists = await queryRunner.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'time_zone_auto_detect'
    `);

    if (autoDetectColumnExists.length === 0) {
      // Add timezone auto-detect preference field
      await queryRunner.query(`
        ALTER TABLE "users" 
        ADD COLUMN "time_zone_auto_detect" boolean NOT NULL DEFAULT true
      `);
    }

    // Check if index exists before creating it
    const indexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_users_time_zone'
    `);

    if (indexExists.length === 0) {
      // Create index for timezone queries
      await queryRunner.query(`
        CREATE INDEX "IDX_users_time_zone" 
        ON "users" ("time_zone")
      `);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_users_time_zone"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "time_zone_auto_detect"`,
    );
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "time_zone"`);
  }
}
