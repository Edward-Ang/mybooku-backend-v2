import { MigrationInterface, QueryRunner } from 'typeorm';

export class RenameR2UrlToSourceUrl1760300000000 implements MigrationInterface {
  name = 'RenameR2UrlToSourceUrl1760300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_photos" 
      RENAME COLUMN "r2_url" TO "source_url"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "business_photos" 
      RENAME COLUMN "source_url" TO "r2_url"
    `);
  }
}