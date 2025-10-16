import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSubscriptionTables1760100000000
  implements MigrationInterface
{
  name = 'CreateSubscriptionTables1760100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create subscription_plans table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscription_plans" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "plan_type" character varying NOT NULL,
        "name" text NOT NULL,
        "description" text,
        "price_monthly" numeric(10,2) NOT NULL,
        "price_yearly" numeric(10,2),
        "features" text NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_subscription_plans" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_subscription_plans_plan_type" UNIQUE ("plan_type")
      )
    `);

    // Create plan_limits table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "plan_limits" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "plan_id" uuid NOT NULL,
        "limit_type" character varying NOT NULL,
        "limit_value" integer,
        CONSTRAINT "PK_plan_limits" PRIMARY KEY ("id"),
        CONSTRAINT "FK_plan_limits_plan_id" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE CASCADE
      )
    `);

    // Create user_subscriptions table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_subscriptions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "plan_id" uuid NOT NULL,
        "status" character varying NOT NULL DEFAULT 'active',
        "started_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL,
        "expires_at" TIMESTAMP(3) WITH TIME ZONE,
        "cancelled_at" TIMESTAMP(3) WITH TIME ZONE,
        "billing_cycle" character varying NOT NULL DEFAULT 'monthly',
        "stripe_subscription_id" text,
        "created_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_subscriptions" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_subscriptions_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_user_subscriptions_plan_id" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id")
      )
    `);

    // Create usage_tracking table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "usage_tracking" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "subscription_id" uuid NOT NULL,
        "business_id" uuid,
        "limit_type" character varying NOT NULL,
        "current_usage" integer NOT NULL DEFAULT 0,
        "period_start" TIMESTAMP(3) WITH TIME ZONE NOT NULL,
        "period_end" TIMESTAMP(3) WITH TIME ZONE NOT NULL,
        "created_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_usage_tracking" PRIMARY KEY ("id"),
        CONSTRAINT "FK_usage_tracking_subscription_id" FOREIGN KEY ("subscription_id") REFERENCES "user_subscriptions"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_usage_tracking_business_id" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE
      )
    `);

    // Create indexes for better performance
    await queryRunner.query(`
      CREATE INDEX "IDX_subscription_plans_plan_type" ON "subscription_plans" ("plan_type")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_user_subscriptions_user_id" ON "user_subscriptions" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_user_subscriptions_status" ON "user_subscriptions" ("status")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_user_subscriptions_expires_at" ON "user_subscriptions" ("expires_at")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_usage_tracking_subscription_limit" ON "usage_tracking" ("subscription_id", "limit_type", "period_start", "period_end")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_usage_tracking_business_limit" ON "usage_tracking" ("business_id", "limit_type", "period_start")
    `);

    // Insert default subscription plans based on subscriptions.md
    await queryRunner.query(`
      INSERT INTO "subscription_plans" ("plan_type", "name", "description", "price_monthly", "price_yearly", "features", "sort_order")
      VALUES
        ('free', 'Starter', 'Perfect for individual service providers and freelancers', 0, 0, 'basic_notifications', 0),
        ('professional', 'Business', 'Ideal for small to medium businesses', 20, 200, 'unlimited_services,booking_history_extended,advanced_availability,in_app_notifications,sub_accounts,basic_analytics,payment_processing,google_calendar_sync,custom_branding,priority_support', 1),
        ('enterprise', 'Scale', 'Built for large businesses, chains, and agencies', 80, 800, 'unlimited_services,unlimited_bookings,booking_history_extended,advanced_availability,in_app_notifications,push_notifications,sub_accounts,multiple_businesses,basic_analytics,advanced_analytics,payment_processing,google_calendar_sync,custom_branding,api_access,priority_support,phone_support', 2)
    `);

    // Insert plan limits based on subscriptions.md
    // Free plan limits
    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'services_total', 5 FROM "subscription_plans" WHERE "plan_type" = 'free'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'bookings_per_month', 100 FROM "subscription_plans" WHERE "plan_type" = 'free'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'sub_accounts_total', 0 FROM "subscription_plans" WHERE "plan_type" = 'free'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'businesses_total', 1 FROM "subscription_plans" WHERE "plan_type" = 'free'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'booking_history_days', 30 FROM "subscription_plans" WHERE "plan_type" = 'free'
    `);

    // Professional plan limits
    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'services_total', NULL FROM "subscription_plans" WHERE "plan_type" = 'professional'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'bookings_per_month', 600 FROM "subscription_plans" WHERE "plan_type" = 'professional'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'sub_accounts_total', 5 FROM "subscription_plans" WHERE "plan_type" = 'professional'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'businesses_total', 1 FROM "subscription_plans" WHERE "plan_type" = 'professional'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'booking_history_days', NULL FROM "subscription_plans" WHERE "plan_type" = 'professional'
    `);

    // Enterprise plan limits (mostly unlimited)
    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'services_total', NULL FROM "subscription_plans" WHERE "plan_type" = 'enterprise'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'bookings_per_month', NULL FROM "subscription_plans" WHERE "plan_type" = 'enterprise'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'sub_accounts_total', NULL FROM "subscription_plans" WHERE "plan_type" = 'enterprise'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'businesses_total', 5 FROM "subscription_plans" WHERE "plan_type" = 'enterprise'
    `);

    await queryRunner.query(`
      INSERT INTO "plan_limits" ("plan_id", "limit_type", "limit_value")
      SELECT id, 'booking_history_days', NULL FROM "subscription_plans" WHERE "plan_type" = 'enterprise'
    `);

    // Create default free subscriptions for existing users
    await queryRunner.query(`
      INSERT INTO "user_subscriptions" ("user_id", "plan_id", "status", "started_at")
      SELECT u.id, sp.id, 'active', u.created_at
      FROM "users" u
      CROSS JOIN "subscription_plans" sp
      WHERE sp.plan_type = 'free'
      AND u.deleted_at IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop tables in reverse order due to foreign key constraints
    await queryRunner.query(`DROP TABLE "usage_tracking"`);
    await queryRunner.query(`DROP TABLE "user_subscriptions"`);
    await queryRunner.query(`DROP TABLE "plan_limits"`);
    await queryRunner.query(`DROP TABLE "subscription_plans"`);
  }
}
