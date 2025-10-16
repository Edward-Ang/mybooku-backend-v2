import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTimezonePreferences1735300000001
  implements MigrationInterface
{
  name = 'CreateTimezonePreferences1735300000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create timezone_preferences table
    await queryRunner.query(`
      CREATE TABLE "timezone_preferences" (
        "id" uuid NOT NULL,
        "user_id" uuid,
        "session_id" text,
        "time_zone" text NOT NULL,
        "is_auto_detected" boolean NOT NULL DEFAULT false,
        "created_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_timezone_preferences" PRIMARY KEY ("id")
      )
    `);

    // Create indexes for efficient querying
    await queryRunner.query(`
      CREATE INDEX "IDX_timezone_preferences_user_id" 
      ON "timezone_preferences" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_timezone_preferences_session_id" 
      ON "timezone_preferences" ("session_id")
    `);

    // Add foreign key constraint to users table
    await queryRunner.query(`
      ALTER TABLE "timezone_preferences" 
      ADD CONSTRAINT "FK_timezone_preferences_user_id" 
      FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "timezone_preferences" DROP CONSTRAINT "FK_timezone_preferences_user_id"`,
    );
    await queryRunner.query(`DROP INDEX "IDX_timezone_preferences_session_id"`);
    await queryRunner.query(`DROP INDEX "IDX_timezone_preferences_user_id"`);
    await queryRunner.query(`DROP TABLE "timezone_preferences"`);
  }
}
