import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeUserIdNullableInNotifications1759831100000
  implements MigrationInterface
{
  name = 'MakeUserIdNullableInNotifications1759831100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop the existing foreign key constraint
    await queryRunner.query(
      `ALTER TABLE "in_app_notifications" DROP CONSTRAINT IF EXISTS "FK_in_app_notifications_user_id"`,
    );

    // Make user_id nullable
    await queryRunner.query(
      `ALTER TABLE "in_app_notifications" ALTER COLUMN "user_id" DROP NOT NULL`,
    );

    // Re-add the foreign key constraint with nullable support
    await queryRunner.query(
      `ALTER TABLE "in_app_notifications" ADD CONSTRAINT "FK_in_app_notifications_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Update indexes to handle nullable user_id
    // Drop old composite indexes
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_in_app_notifications_business_user_created"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_in_app_notifications_business_user_read"`,
    );

    // Recreate indexes (they will automatically handle NULL values)
    await queryRunner.query(
      `CREATE INDEX "IDX_in_app_notifications_business_user_created" ON "in_app_notifications" ("business_id", "user_id", "created_at")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_in_app_notifications_business_user_read" ON "in_app_notifications" ("business_id", "user_id", "read")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop the foreign key
    await queryRunner.query(
      `ALTER TABLE "in_app_notifications" DROP CONSTRAINT IF EXISTS "FK_in_app_notifications_user_id"`,
    );

    // Make user_id NOT NULL again (this will fail if there are NULL values)
    await queryRunner.query(
      `ALTER TABLE "in_app_notifications" ALTER COLUMN "user_id" SET NOT NULL`,
    );

    // Re-add the foreign key constraint
    await queryRunner.query(
      `ALTER TABLE "in_app_notifications" ADD CONSTRAINT "FK_in_app_notifications_user_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}
