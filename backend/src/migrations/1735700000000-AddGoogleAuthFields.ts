import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddGoogleAuthFields1735700000000 implements MigrationInterface {
  name = 'AddGoogleAuthFields1735700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add Google-specific fields to users table
    await queryRunner.query(`
      ALTER TABLE "users" 
      ADD COLUMN "google_id" text,
      ADD COLUMN "profile_picture" text,
      ADD COLUMN "email_verified" boolean NOT NULL DEFAULT false,
      ADD COLUMN "auth_provider" text NOT NULL DEFAULT 'local'
    `);

    // Add unique constraint on google_id
    await queryRunner.query(`
      ALTER TABLE "users" 
      ADD CONSTRAINT "UQ_users_google_id" UNIQUE ("google_id")
    `);

    // Add check constraint for auth_provider enum
    await queryRunner.query(`
      ALTER TABLE "users" 
      ADD CONSTRAINT "CHK_users_auth_provider" 
      CHECK ("auth_provider" IN ('local', 'google', 'both'))
    `);

    // Make password_hash nullable for Google users
    await queryRunner.query(`
      ALTER TABLE "users" 
      ALTER COLUMN "password_hash" DROP NOT NULL
    `);

    // Add index on google_id for faster lookups
    await queryRunner.query(`
      CREATE INDEX "IDX_users_google_id" ON "users" ("google_id")
    `);

    // Add index on auth_provider for filtering
    await queryRunner.query(`
      CREATE INDEX "IDX_users_auth_provider" ON "users" ("auth_provider")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop indexes
    await queryRunner.query(`DROP INDEX "IDX_users_auth_provider"`);
    await queryRunner.query(`DROP INDEX "IDX_users_google_id"`);

    // Make password_hash NOT NULL again (this might fail if there are Google users)
    await queryRunner.query(`
      ALTER TABLE "users" 
      ALTER COLUMN "password_hash" SET NOT NULL
    `);

    // Drop constraints
    await queryRunner.query(`
      ALTER TABLE "users" 
      DROP CONSTRAINT "CHK_users_auth_provider"
    `);

    await queryRunner.query(`
      ALTER TABLE "users" 
      DROP CONSTRAINT "UQ_users_google_id"
    `);

    // Drop columns
    await queryRunner.query(`
      ALTER TABLE "users" 
      DROP COLUMN "auth_provider",
      DROP COLUMN "email_verified",
      DROP COLUMN "profile_picture",
      DROP COLUMN "google_id"
    `);
  }
}
