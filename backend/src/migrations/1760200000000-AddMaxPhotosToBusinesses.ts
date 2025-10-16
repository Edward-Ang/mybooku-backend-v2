import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMaxPhotosToBusinesses1760200000000 implements MigrationInterface {
  name = 'AddMaxPhotosToBusinesses1760200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses" 
      ADD COLUMN "max_photos" integer NOT NULL DEFAULT 10
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "businesses" 
      DROP COLUMN "max_photos"
    `);
  }
}