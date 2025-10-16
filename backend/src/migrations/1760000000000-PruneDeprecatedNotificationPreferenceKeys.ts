import { MigrationInterface, QueryRunner } from 'typeorm';

export class PruneDeprecatedNotificationPreferenceKeys1760000000000
  implements MigrationInterface
{
  name = 'PruneDeprecatedNotificationPreferenceKeys1760000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Remove deprecated keys from existing JSONB preferences rows
    await queryRunner.query(`
      UPDATE "user_notification_preferences"
      SET preferences = preferences
        - 'bookingUpdates'
        - 'emergencyAlerts'
        - 'showBadgeCount'
        - 'autoMarkReadOnView'
    `);

    // Ensure column default no longer contains deprecated keys
    await queryRunner.query(`
      ALTER TABLE "user_notification_preferences"
      ALTER COLUMN "preferences"
      SET DEFAULT '{
        "enabled": false,
        "bookingReminders": false,
        "bookingCancellations": false,
        "bookingCreated": false,
        "reminderTiming": 60
      }'::jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Re-add keys with safe defaults
    await queryRunner.query(`
      UPDATE "user_notification_preferences"
      SET preferences = jsonb_set(
        jsonb_set(
          jsonb_set(
            jsonb_set(preferences, '{bookingUpdates}', 'false'::jsonb, true),
            '{emergencyAlerts}', 'true'::jsonb, true
          ),
          '{showBadgeCount}', 'false'::jsonb, true
        ),
        '{autoMarkReadOnView}', 'false'::jsonb, true
      )
    `);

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
  }
}
