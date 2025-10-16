import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPaymentFailureTracking1759423812566 implements MigrationInterface {
    name = 'AddPaymentFailureTracking1759423812566'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DO $$ BEGIN ALTER TABLE "timezone_preferences" DROP CONSTRAINT "FK_timezone_preferences_user_id"; EXCEPTION WHEN undefined_object THEN null; END $$;`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_timezone_preferences_user_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_timezone_preferences_session_id"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_timezone_preferences_created_at"`);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_e6a7d8fa4c80348d9d901deba9" ON "timezone_preferences" ("session_id") `);
        await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_6b2f711ed467c85db5d31715cf" ON "timezone_preferences" ("user_id") `);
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
