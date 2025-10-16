import { MigrationInterface, QueryRunner } from 'typeorm';

export class RemoveCapacityFromServices1759722600000
  implements MigrationInterface
{
  name = 'RemoveCapacityFromServices1759722600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "services" DROP COLUMN IF EXISTS "capacity"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "services" ADD COLUMN "capacity" integer NOT NULL DEFAULT 1`,
    );
  }
}
