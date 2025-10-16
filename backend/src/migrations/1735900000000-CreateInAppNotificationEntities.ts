import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInAppNotificationEntities1735900000000
  implements MigrationInterface
{
  name = 'CreateInAppNotificationEntities1735900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // First, drop the push_subscriptions table and its related indexes/constraints if they exist
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_preferences"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_business_active"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_last_used"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_is_active"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_endpoint"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_business_id"`,
    );

    await queryRunner.query(
      `ALTER TABLE "push_subscriptions" DROP CONSTRAINT IF EXISTS "FK_push_subscriptions_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "push_subscriptions" DROP CONSTRAINT IF EXISTS "FK_push_subscriptions_business"`,
    );

    await queryRunner.query(`DROP TABLE IF EXISTS "push_subscriptions"`);

    // Check if in_app_notifications table already exists, if not create it
    const inAppNotificationsExists = await queryRunner.hasTable(
      'in_app_notifications',
    );

    if (!inAppNotificationsExists) {
      // Rename notification_history table to in_app_notifications
      await queryRunner.query(
        `ALTER TABLE "notification_history" RENAME TO "in_app_notifications"`,
      );

      // Add new columns to in_app_notifications
      await queryRunner.query(`
        ALTER TABLE "in_app_notifications" 
        ADD COLUMN "customer_id" uuid,
        ADD COLUMN "read_at" timestamptz(3)
      `);

      // Make user_id NOT NULL (it should already be, but ensuring consistency)
      await queryRunner.query(`
        ALTER TABLE "in_app_notifications" 
        ALTER COLUMN "user_id" SET NOT NULL
      `);

      // Remove delivery_status and error_message columns as they're not needed for in-app notifications
      await queryRunner.query(`
        ALTER TABLE "in_app_notifications" 
        DROP COLUMN IF EXISTS "delivery_status",
        DROP COLUMN IF EXISTS "error_message"
      `);

      // Update existing indexes for in_app_notifications
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_business_id"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_user_id"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_booking_id"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_type"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_read"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_delivery_status"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_created_at"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_business_read"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_user_read"`,
      );
      await queryRunner.query(
        `DROP INDEX IF EXISTS "IDX_notification_history_data"`,
      );

      // Update foreign key constraint names
      await queryRunner.query(
        `ALTER TABLE "in_app_notifications" DROP CONSTRAINT IF EXISTS "FK_notification_history_business"`,
      );
      await queryRunner.query(
        `ALTER TABLE "in_app_notifications" DROP CONSTRAINT IF EXISTS "FK_notification_history_user"`,
      );
      await queryRunner.query(
        `ALTER TABLE "in_app_notifications" DROP CONSTRAINT IF EXISTS "FK_notification_history_booking"`,
      );

      await queryRunner.query(`
        ALTER TABLE "in_app_notifications" 
        ADD CONSTRAINT "FK_in_app_notifications_business" 
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE
      `);

      await queryRunner.query(`
        ALTER TABLE "in_app_notifications" 
        ADD CONSTRAINT "FK_in_app_notifications_user" 
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      `);

      await queryRunner.query(`
        ALTER TABLE "in_app_notifications" 
        ADD CONSTRAINT "FK_in_app_notifications_booking" 
        FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE SET NULL
      `);
    } else {
      // If in_app_notifications already exists, just ensure it has the right columns
      const hasCustomerId = await queryRunner.hasColumn(
        'in_app_notifications',
        'customer_id',
      );
      const hasReadAt = await queryRunner.hasColumn(
        'in_app_notifications',
        'read_at',
      );

      if (!hasCustomerId) {
        await queryRunner.query(
          `ALTER TABLE "in_app_notifications" ADD COLUMN "customer_id" uuid`,
        );
      }

      if (!hasReadAt) {
        await queryRunner.query(
          `ALTER TABLE "in_app_notifications" ADD COLUMN "read_at" timestamptz(3)`,
        );
      }

      // Remove old columns if they exist
      const hasDeliveryStatus = await queryRunner.hasColumn(
        'in_app_notifications',
        'delivery_status',
      );
      const hasErrorMessage = await queryRunner.hasColumn(
        'in_app_notifications',
        'error_message',
      );

      if (hasDeliveryStatus) {
        await queryRunner.query(
          `ALTER TABLE "in_app_notifications" DROP COLUMN "delivery_status"`,
        );
      }

      if (hasErrorMessage) {
        await queryRunner.query(
          `ALTER TABLE "in_app_notifications" DROP COLUMN "error_message"`,
        );
      }
    }

    // Create new indexes for in_app_notifications with performance optimization
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_business_user_created" 
      ON "in_app_notifications" ("business_id", "user_id", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_business_user_read" 
      ON "in_app_notifications" ("business_id", "user_id", "read")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_created_at" 
      ON "in_app_notifications" ("created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_business_id" 
      ON "in_app_notifications" ("business_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_user_id" 
      ON "in_app_notifications" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_booking_id" 
      ON "in_app_notifications" ("booking_id")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_type" 
      ON "in_app_notifications" ("type")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_read" 
      ON "in_app_notifications" ("read")
    `);

    // Create GIN index for JSONB data column
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_in_app_notifications_data" 
      ON "in_app_notifications" USING gin ("data")
    `);

    // Create user_notification_preferences table
    const userPreferencesExists = await queryRunner.hasTable(
      'user_notification_preferences',
    );

    if (!userPreferencesExists) {
      await queryRunner.query(`
        CREATE TABLE "user_notification_preferences" (
          "id" uuid NOT NULL,
          "business_id" uuid NOT NULL,
          "user_id" uuid NOT NULL,
          "preferences" jsonb NOT NULL DEFAULT '{
            "enabled": true,
            "bookingReminders": true,
            "bookingCancellations": true,
            "bookingUpdates": true,
            "bookingCreated": true,
            "emergencyAlerts": true,
            "reminderTiming": 60,
            "showBadgeCount": true,
            "autoMarkReadOnView": false
          }'::jsonb,
          "created_at" timestamptz(3) NOT NULL DEFAULT now(),
          "updated_at" timestamptz(3) NOT NULL DEFAULT now(),
          CONSTRAINT "PK_user_notification_preferences" PRIMARY KEY ("id")
        )
      `);

      // Add foreign key constraints for user_notification_preferences
      await queryRunner.query(`
        ALTER TABLE "user_notification_preferences" 
        ADD CONSTRAINT "FK_user_notification_preferences_business" 
        FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE
      `);

      await queryRunner.query(`
        ALTER TABLE "user_notification_preferences" 
        ADD CONSTRAINT "FK_user_notification_preferences_user" 
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      `);

      // Create unique index for business-user combination
      await queryRunner.query(`
        CREATE UNIQUE INDEX "IDX_user_notification_preferences_business_user" 
        ON "user_notification_preferences" ("business_id", "user_id")
      `);

      // Create GIN index for preferences JSONB column
      await queryRunner.query(`
        CREATE INDEX "IDX_user_notification_preferences_preferences" 
        ON "user_notification_preferences" USING gin ("preferences")
      `);
    }

    // Drop the delivery_status_enum as it's no longer needed
    await queryRunner.query(`DROP TYPE IF EXISTS "delivery_status_enum"`);

    // Drop the old notification_history table if it still exists and is different from in_app_notifications
    const notificationHistoryExists = await queryRunner.hasTable(
      'notification_history',
    );
    if (notificationHistoryExists) {
      // Only drop if it's not the same as in_app_notifications (in case rename didn't work)
      const inAppExists = await queryRunner.hasTable('in_app_notifications');
      if (inAppExists) {
        await queryRunner.query(`DROP TABLE IF EXISTS "notification_history"`);
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Recreate delivery_status enum
    await queryRunner.query(`
      CREATE TYPE "delivery_status_enum" AS ENUM(
        'pending', 
        'sent', 
        'delivered', 
        'failed'
      )
    `);

    // Drop user_notification_preferences table
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_user_notification_preferences_preferences"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_user_notification_preferences_business_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_notification_preferences" DROP CONSTRAINT IF EXISTS "FK_user_notification_preferences_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_notification_preferences" DROP CONSTRAINT IF EXISTS "FK_user_notification_preferences_business"`,
    );
    await queryRunner.query(
      `DROP TABLE IF EXISTS "user_notification_preferences"`,
    );

    // Rename in_app_notifications back to notification_history
    await queryRunner.query(
      `ALTER TABLE "in_app_notifications" RENAME TO "notification_history"`,
    );

    // Remove new columns
    await queryRunner.query(`
      ALTER TABLE "notification_history" 
      DROP COLUMN IF EXISTS "customer_id",
      DROP COLUMN IF EXISTS "read_at"
    `);

    // Add back delivery_status and error_message columns
    await queryRunner.query(`
      ALTER TABLE "notification_history" 
      ADD COLUMN "delivery_status" "delivery_status_enum" NOT NULL DEFAULT 'pending',
      ADD COLUMN "error_message" text
    `);

    // Make user_id nullable again
    await queryRunner.query(`
      ALTER TABLE "notification_history" 
      ALTER COLUMN "user_id" DROP NOT NULL
    `);

    // Drop new indexes
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_data"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_read"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_type"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_booking_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_business_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_created_at"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_business_user_read"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_in_app_notifications_business_user_created"`,
    );

    // Drop new foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "notification_history" DROP CONSTRAINT IF EXISTS "FK_in_app_notifications_booking"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_history" DROP CONSTRAINT IF EXISTS "FK_in_app_notifications_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_history" DROP CONSTRAINT IF EXISTS "FK_in_app_notifications_business"`,
    );

    // Recreate old indexes and constraints
    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_business_id" 
      ON "notification_history" ("business_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_user_id" 
      ON "notification_history" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_booking_id" 
      ON "notification_history" ("booking_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_type" 
      ON "notification_history" ("type")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_read" 
      ON "notification_history" ("read")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_delivery_status" 
      ON "notification_history" ("delivery_status")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_created_at" 
      ON "notification_history" ("created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_business_read" 
      ON "notification_history" ("business_id", "read")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_user_read" 
      ON "notification_history" ("user_id", "read")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_data" 
      ON "notification_history" USING gin ("data")
    `);

    // Recreate old foreign key constraints
    await queryRunner.query(`
      ALTER TABLE "notification_history" 
      ADD CONSTRAINT "FK_notification_history_business" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE "notification_history" 
      ADD CONSTRAINT "FK_notification_history_user" 
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE "notification_history" 
      ADD CONSTRAINT "FK_notification_history_booking" 
      FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE SET NULL
    `);

    // Recreate push_subscriptions table
    await queryRunner.query(`
      CREATE TABLE "push_subscriptions" (
        "id" uuid NOT NULL,
        "business_id" uuid NOT NULL,
        "user_id" uuid,
        "endpoint" text NOT NULL,
        "p256dh_key" text NOT NULL,
        "auth_key" text NOT NULL,
        "preferences" jsonb NOT NULL DEFAULT '{
          "bookingReminders": true,
          "bookingCancellations": true,
          "reminderTiming": 60
        }'::jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "last_used" timestamptz(3),
        "created_at" timestamptz(3) NOT NULL DEFAULT now(),
        "updated_at" timestamptz(3) NOT NULL DEFAULT now(),
        CONSTRAINT "PK_push_subscriptions" PRIMARY KEY ("id")
      )
    `);

    // Recreate push_subscriptions constraints and indexes
    await queryRunner.query(`
      ALTER TABLE "push_subscriptions" 
      ADD CONSTRAINT "FK_push_subscriptions_business" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE "push_subscriptions" 
      ADD CONSTRAINT "FK_push_subscriptions_user" 
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_business_id" 
      ON "push_subscriptions" ("business_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_user_id" 
      ON "push_subscriptions" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_endpoint" 
      ON "push_subscriptions" ("endpoint")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_is_active" 
      ON "push_subscriptions" ("is_active")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_last_used" 
      ON "push_subscriptions" ("last_used")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_business_active" 
      ON "push_subscriptions" ("business_id", "is_active")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_preferences" 
      ON "push_subscriptions" USING gin ("preferences")
    `);
  }
}
