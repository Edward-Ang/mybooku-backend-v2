import { MigrationInterface, QueryRunner } from "typeorm";

export class UpdateServiceAndBusinessNameLengths1760109067577 implements MigrationInterface {
    name = 'UpdateServiceAndBusinessNameLengths1760109067577'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "timezone_preferences" DROP CONSTRAINT "FK_timezone_preferences_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_timezone_preferences_user_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_timezone_preferences_session_id"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_timezone_preferences_created_at"`);
        await queryRunner.query(`ALTER TABLE "services" DROP COLUMN "name"`);
        await queryRunner.query(`ALTER TABLE "services" ADD "name" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "services" DROP COLUMN "description"`);
        await queryRunner.query(`ALTER TABLE "services" ADD "description" character varying(1000)`);
        await queryRunner.query(`ALTER TABLE "businesses" DROP COLUMN "name"`);
        await queryRunner.query(`ALTER TABLE "businesses" ADD "name" character varying(100) NOT NULL`);
        await queryRunner.query(`ALTER TABLE "businesses" DROP COLUMN "description"`);
        await queryRunner.query(`ALTER TABLE "businesses" ADD "description" character varying(1000) NOT NULL`);
        await queryRunner.query(`CREATE INDEX "IDX_e6a7d8fa4c80348d9d901deba9" ON "timezone_preferences" ("session_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_6b2f711ed467c85db5d31715cf" ON "timezone_preferences" ("user_id") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_6b2f711ed467c85db5d31715cf"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_e6a7d8fa4c80348d9d901deba9"`);
        await queryRunner.query(`ALTER TABLE "businesses" DROP COLUMN "description"`);
        await queryRunner.query(`ALTER TABLE "businesses" ADD "description" text NOT NULL`);
        await queryRunner.query(`ALTER TABLE "businesses" DROP COLUMN "name"`);
        await queryRunner.query(`ALTER TABLE "businesses" ADD "name" text NOT NULL`);
        await queryRunner.query(`ALTER TABLE "services" DROP COLUMN "description"`);
        await queryRunner.query(`ALTER TABLE "services" ADD "description" text`);
        await queryRunner.query(`ALTER TABLE "services" DROP COLUMN "name"`);
        await queryRunner.query(`ALTER TABLE "services" ADD "name" text NOT NULL`);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_created_at" ON "timezone_preferences" ("created_at") `);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_session_id" ON "timezone_preferences" ("session_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_timezone_preferences_user_id" ON "timezone_preferences" ("user_id") `);
        await queryRunner.query(`ALTER TABLE "timezone_preferences" ADD CONSTRAINT "FK_timezone_preferences_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

}
