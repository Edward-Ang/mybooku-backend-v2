import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveUserPreferencesColumn1735800000000
  implements MigrationInterface
{
  name = 'RemoveUserPreferencesColumn1735800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop the GIN index on preferences column if it exists
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_preferences"`);

    // Drop preferences column from users table
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN IF EXISTS "preferences"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Add preferences column back to users table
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

    // Create GIN index for preferences JSONB column
    await queryRunner.query(`
      CREATE INDEX "IDX_users_preferences" ON "users" USING GIN ("preferences")
    `);
  }
}
