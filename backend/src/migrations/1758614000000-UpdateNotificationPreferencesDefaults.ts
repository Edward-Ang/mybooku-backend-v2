import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateNotificationPreferencesDefaults1758614000000
  implements MigrationInterface
{
  name = 'UpdateNotificationPreferencesDefaults1758614000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Update the default value for the preferences column in user_notification_preferences table
    await queryRunner.query(`
            ALTER TABLE "user_notification_preferences" 
            ALTER COLUMN "preferences" 
            SET DEFAULT '{
                "enabled": false,
                "bookingReminders": false,
                "bookingCancellations": false,
                "bookingUpdates": false,
                "bookingCreated": false,
                "emergencyAlerts": true,
                "reminderTiming": 60,
                "showBadgeCount": false,
                "autoMarkReadOnView": false
            }'::jsonb
        `);

    // Note: We don't update existing records to preserve user choices
    // Only new records will get the new defaults
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Revert to the old default values
    await queryRunner.query(`
            ALTER TABLE "user_notification_preferences" 
            ALTER COLUMN "preferences" 
            SET DEFAULT '{
                "enabled": true,
                "bookingReminders": true,
                "bookingCancellations": true,
                "bookingUpdates": true,
                "bookingCreated": true,
                "emergencyAlerts": true,
                "reminderTiming": 60,
                "showBadgeCount": true,
                "autoMarkReadOnView": false
            }'::jsonb
        `);
  }
}
