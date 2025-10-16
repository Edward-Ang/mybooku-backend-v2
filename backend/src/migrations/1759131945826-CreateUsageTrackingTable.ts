import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateUsageTrackingTable1759131945826 implements MigrationInterface {
    name = 'CreateUsageTrackingTable1759131945826'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "timezone_preferences" DROP CONSTRAINT "FK_timezone_preferences_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_timezone_preferences_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_timezone_preferences_session_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_timezone_preferences_created_at"`);
        await queryRunner.query(`DO $$ BEGIN CREATE TYPE "public"."usage_tracking_limit_type_enum" AS ENUM('bookings_per_month', 'booking_history_days', 'services_total', 'sub_accounts_total', 'businesses_total'); EXCEPTION WHEN duplicate_object THEN null; END $$;`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "usage_tracking" ("id" uuid NOT NULL, "subscription_id" uuid NOT NULL, "limit_type" "public"."usage_tracking_limit_type_enum" NOT NULL, "current_usage" integer NOT NULL DEFAULT '0', "period_start" TIMESTAMP(3) WITH TIME ZONE NOT NULL, "period_end" TIMESTAMP(3) WITH TIME ZONE NOT NULL, "reset_count" integer NOT NULL DEFAULT '0', "last_increment_at" TIMESTAMP(3) WITH TIME ZONE, "metadata" jsonb, "created_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2879a43395bb513204f88769aa6" PRIMARY KEY ("id")); COMMENT ON COLUMN "usage_tracking"."current_usage" IS 'Current usage count for this limit type'; COMMENT ON COLUMN "usage_tracking"."period_start" IS 'Start of the current tracking period'; COMMENT ON COLUMN "usage_tracking"."period_end" IS 'End of the current tracking period'; COMMENT ON COLUMN "usage_tracking"."reset_count" IS 'Number of times this usage has been reset'; COMMENT ON COLUMN "usage_tracking"."last_increment_at" IS 'Timestamp of the last usage increment'; COMMENT ON COLUMN "usage_tracking"."metadata" IS 'Additional metadata for usage tracking'`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_3f27fca04eb017c15b879b63f5" ON "usage_tracking" ("subscription_id", "limit_type", "created_at") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_5226a9e633ba59888da0333a88" ON "usage_tracking" ("subscription_id", "limit_type", "period_start") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_e6a7d8fa4c80348d9d901deba9" ON "timezone_preferences" ("session_id") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_6b2f711ed467c85db5d31715cf" ON "timezone_preferences" ("user_id") `);
        await queryRunner.query(`DO $$ BEGIN ALTER TABLE "usage_tracking" ADD CONSTRAINT "FK_ea4c7a554ded13d5709f5319952" FOREIGN KEY ("subscription_id") REFERENCES "user_subscriptions"("id") ON DELETE CASCADE ON UPDATE NO ACTION; EXCEPTION WHEN duplicate_object THEN null; END $$;`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "usage_tracking" DROP CONSTRAINT "FK_ea4c7a554ded13d5709f5319952"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_6b2f711ed467c85db5d31715cf"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e6a7d8fa4c80348d9d901deba9"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5226a9e633ba59888da0333a88"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_3f27fca04eb017c15b879b63f5"`);
        await queryRunner.query(`DROP TABLE "usage_tracking"`);
        await queryRunner.query(`DROP TYPE "public"."usage_tracking_limit_type_enum"`);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_created_at" ON "timezone_preferences" ("created_at") `);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_session_id" ON "timezone_preferences" ("session_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_user_id" ON "timezone_preferences" ("user_id") `);
        await queryRunner.query(`ALTER TABLE "timezone_preferences" ADD CONSTRAINT "FK_timezone_preferences_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
