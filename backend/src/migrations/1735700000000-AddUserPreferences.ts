import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserPreferences1735700000000 implements MigrationInterface {
  name = 'AddUserPreferences1735700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add preferences column to users table
    await queryRunner.query(`
      ALTER TABLE "users" 
      ADD COLUMN "preferences" jsonb DEFAULT '{
        "email": {
          "bookingConfirmations": true,
          "bookingReminders": true,
          "cancellations": true,
          "systemUpdates": false
        },
        "push": {
          "bookingReminders": true,
          "bookingCancellations": true,
          "reminderTiming": 60,
          "enabled": false
        },
        "sms": {
          "bookingReminders": false,
          "emergencyAlerts": true
        }
      }'::jsonb
    `);

    // Create index on preferences for efficient queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_preferences" 
      ON "users" USING gin ("preferences")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop index
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_preferences"`);

    // Drop preferences column
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "preferences"`);
  }
}
