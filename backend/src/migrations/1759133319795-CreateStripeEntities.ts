import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateStripeEntities1759133319795 implements MigrationInterface {
    name = 'CreateStripeEntities1759133319795'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DO $$ BEGIN CREATE TYPE "public"."stripe_payment_methods_type_enum" AS ENUM('card', 'us_bank_account', 'sepa_debit', 'paypal', 'apple_pay', 'google_pay'); EXCEPTION WHEN duplicate_object THEN null; END $$;`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "stripe_payment_methods" ("id" uuid NOT NULL, "customer_id" uuid NOT NULL, "stripe_payment_method_id" text NOT NULL, "type" "public"."stripe_payment_methods_type_enum" NOT NULL, "card_last4" text, "card_brand" text, "card_exp_month" integer, "card_exp_year" integer, "metadata" jsonb, "created_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_c56686fb61c70e07bb0e5f3c2f0" UNIQUE ("stripe_payment_method_id"), CONSTRAINT "PK_8d7e2db203229f79c8aa377d01a" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE IF NOT EXISTS "stripe_customers" ("id" uuid NOT NULL, "user_id" uuid NOT NULL, "stripe_customer_id" text NOT NULL, "email" text NOT NULL, "name" text, "default_payment_method_id" text, "metadata" jsonb, "created_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_788f896d391ed9f54f32cef923e" UNIQUE ("stripe_customer_id"), CONSTRAINT "PK_04d1cce981fe2fc3688e52bf2b6" PRIMARY KEY ("id")); COMMENT ON COLUMN "stripe_customers"."stripe_customer_id" IS 'Stripe customer ID'; COMMENT ON COLUMN "stripe_customers"."email" IS 'Customer email in Stripe'; COMMENT ON COLUMN "stripe_customers"."name" IS 'Customer name in Stripe'; COMMENT ON COLUMN "stripe_customers"."default_payment_method_id" IS 'Default payment method ID in Stripe'; COMMENT ON COLUMN "stripe_customers"."metadata" IS 'Additional customer metadata'`);
        await queryRunner.query(`DO $$ BEGIN ALTER TABLE "stripe_payment_methods" ADD CONSTRAINT "FK_2a55163092eb15a58e5877f17a7" FOREIGN KEY ("customer_id") REFERENCES "stripe_customers"("id") ON DELETE CASCADE ON UPDATE NO ACTION; EXCEPTION WHEN duplicate_object THEN null; END $$;`);
        await queryRunner.query(`DO $$ BEGIN ALTER TABLE "stripe_customers" ADD CONSTRAINT "FK_a613fdabcd9ae32b5ca3645ba77" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION; EXCEPTION WHEN duplicate_object THEN null; END $$;`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "stripe_customers" DROP CONSTRAINT "FK_a613fdabcd9ae32b5ca3645ba77"`);
        await queryRunner.query(`ALTER TABLE "stripe_payment_methods" DROP CONSTRAINT "FK_2a55163092eb15a58e5877f17a7"`);
        await queryRunner.query(`ALTER TABLE "usage_tracking" DROP CONSTRAINT "FK_ea4c7a554ded13d5709f5319952"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_6b2f711ed467c85db5d31715cf"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e6a7d8fa4c80348d9d901deba9"`);
        await queryRunner.query(`DROP TABLE "stripe_customers"`);
        await queryRunner.query(`DROP TABLE "stripe_payment_methods"`);
        await queryRunner.query(`DROP TYPE "public"."stripe_payment_methods_type_enum"`);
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
