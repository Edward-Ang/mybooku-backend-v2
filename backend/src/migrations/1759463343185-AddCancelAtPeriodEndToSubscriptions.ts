import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCancelAtPeriodEndToSubscriptions1759463343185 implements MigrationInterface {
    name = 'AddCancelAtPeriodEndToSubscriptions1759463343185'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user_subscriptions" ADD COLUMN IF NOT EXISTS "cancel_at_period_end" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`COMMENT ON COLUMN "user_subscriptions"."cancel_at_period_end" IS 'True if subscription is set to cancel at the end of the billing period'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "user_subscriptions" DROP COLUMN IF EXISTS "cancel_at_period_end"`);
    }

}
