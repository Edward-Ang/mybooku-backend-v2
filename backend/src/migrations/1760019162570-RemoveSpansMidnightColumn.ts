import { MigrationInterface, QueryRunner } from "typeorm";

export class RemoveSpansMidnightColumn1760019162570 implements MigrationInterface {
    name = 'RemoveSpansMidnightColumn1760019162570'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Remove the spans_midnight column from availability_period table
        await queryRunner.query(`ALTER TABLE "availability_period" DROP COLUMN IF EXISTS "spans_midnight"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Restore the spans_midnight column if migration is reverted
        await queryRunner.query(`ALTER TABLE "availability_period" ADD "spans_midnight" boolean NOT NULL DEFAULT false`);
    }

}
