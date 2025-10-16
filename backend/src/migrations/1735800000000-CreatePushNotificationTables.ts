import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePushNotificationTables1735800000000
  implements MigrationInterface
{
  name = 'CreatePushNotificationTables1735800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create notification_type enum
    await queryRunner.query(`
      CREATE TYPE "notification_type_enum" AS ENUM(
        'booking_reminder', 
        'booking_cancellation', 
        'booking_created', 
        'booking_updated'
      )
    `);

    // Create delivery_status enum
    await queryRunner.query(`
      CREATE TYPE "delivery_status_enum" AS ENUM(
        'pending', 
        'sent', 
        'delivered', 
        'failed'
      )
    `);

    // Create push_subscriptions table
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

    // Create notification_history table
    await queryRunner.query(`
      CREATE TABLE "notification_history" (
        "id" uuid NOT NULL,
        "business_id" uuid NOT NULL,
        "user_id" uuid,
        "booking_id" uuid,
        "type" "notification_type_enum" NOT NULL,
        "title" varchar(255) NOT NULL,
        "message" text NOT NULL,
        "data" jsonb,
        "read" boolean NOT NULL DEFAULT false,
        "delivery_status" "delivery_status_enum" NOT NULL DEFAULT 'pending',
        "error_message" text,
        "created_at" timestamptz(3) NOT NULL DEFAULT now(),
        "updated_at" timestamptz(3) NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notification_history" PRIMARY KEY ("id")
      )
    `);

    // Add foreign key constraints for push_subscriptions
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

    // Add foreign key constraints for notification_history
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

    // Create indexes for push_subscriptions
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

    // Create indexes for notification_history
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

    // Create composite indexes for common queries
    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_business_active" 
      ON "push_subscriptions" ("business_id", "is_active")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_business_read" 
      ON "notification_history" ("business_id", "read")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_user_read" 
      ON "notification_history" ("user_id", "read")
    `);

    // Create GIN index for JSONB columns for efficient queries
    await queryRunner.query(`
      CREATE INDEX "IDX_push_subscriptions_preferences" 
      ON "push_subscriptions" USING gin ("preferences")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_notification_history_data" 
      ON "notification_history" USING gin ("data")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_data"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_preferences"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_user_read"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_business_read"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_push_subscriptions_business_active"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_created_at"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_delivery_status"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_read"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_type"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_booking_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_notification_history_business_id"`,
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

    // Drop foreign key constraints
    await queryRunner.query(
      `ALTER TABLE "notification_history" DROP CONSTRAINT "FK_notification_history_booking"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_history" DROP CONSTRAINT "FK_notification_history_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notification_history" DROP CONSTRAINT "FK_notification_history_business"`,
    );
    await queryRunner.query(
      `ALTER TABLE "push_subscriptions" DROP CONSTRAINT "FK_push_subscriptions_user"`,
    );
    await queryRunner.query(
      `ALTER TABLE "push_subscriptions" DROP CONSTRAINT "FK_push_subscriptions_business"`,
    );

    // Drop tables
    await queryRunner.query(`DROP TABLE "notification_history"`);
    await queryRunner.query(`DROP TABLE "push_subscriptions"`);

    // Drop enums
    await queryRunner.query(`DROP TYPE "delivery_status_enum"`);
    await queryRunner.query(`DROP TYPE "notification_type_enum"`);
  }
}
