import { MigrationInterface, QueryRunner } from "typeorm";

export class AddStripePriceIdsToPlans1759167276916 implements MigrationInterface {
    name = 'AddStripePriceIdsToPlans1759167276916'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "subscription_plans" ADD COLUMN IF NOT EXISTS "stripe_price_id_monthly" text`);
        await queryRunner.query(`ALTER TABLE "subscription_plans" ADD COLUMN IF NOT EXISTS "stripe_price_id_yearly" text`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_6b2f711ed467c85db5d31715cf"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e6a7d8fa4c80348d9d901deba9"`);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_created_at" ON "timezone_preferences" ("created_at") `);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_session_id" ON "timezone_preferences" ("session_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_user_id" ON "timezone_preferences" ("user_id") `);
        await queryRunner.query(`ALTER TABLE "timezone_preferences" ADD CONSTRAINT "FK_timezone_preferences_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
