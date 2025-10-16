import { MigrationInterface, QueryRunner } from "typeorm";

export class AddScheduledDowngradeToSubscriptions1759250492520 implements MigrationInterface {
    name = 'AddScheduledDowngradeToSubscriptions1759250492520'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user_subscriptions" ADD COLUMN IF NOT EXISTS "scheduled_downgrade_plan_id" uuid`);
        await queryRunner.query(`COMMENT ON COLUMN "user_subscriptions"."scheduled_downgrade_plan_id" IS 'Plan to downgrade to at end of billing period'`);
        await queryRunner.query(`ALTER TABLE "user_subscriptions" ADD COLUMN IF NOT EXISTS "scheduled_downgrade_at" TIMESTAMP(3) WITH TIME ZONE`);
        await queryRunner.query(`COMMENT ON COLUMN "user_subscriptions"."scheduled_downgrade_at" IS 'When the scheduled downgrade will take effect'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user_subscriptions" DROP COLUMN IF EXISTS "scheduled_downgrade_at"`);
        await queryRunner.query(`ALTER TABLE "user_subscriptions" DROP COLUMN IF EXISTS "scheduled_downgrade_plan_id"`);
    }
}
