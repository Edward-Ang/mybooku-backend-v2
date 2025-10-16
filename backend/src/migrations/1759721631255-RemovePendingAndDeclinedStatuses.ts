import { MigrationInterface, QueryRunner } from "typeorm";

export class RemovePendingAndDeclinedStatuses1759721631255 implements MigrationInterface {
    name = 'RemovePendingAndDeclinedStatuses1759721631255'

    public async up(queryRunner: QueryRunner): Promise<void> {
        // Check if the old enum type still exists
        const enumExists = await queryRunner.query(`
            SELECT EXISTS (
                SELECT 1 FROM pg_type WHERE typname = 'bookings_status_enum'
            ) as exists
        `);

        if (!enumExists[0].exists) {
            // Enum has already been migrated, skip
            return;
        }

        // First, migrate existing bookings with pending/declined status using text casting
        // This avoids enum validation issues
        await queryRunner.query(`
            UPDATE "bookings"
            SET "status" = 'approved'::"bookings_status_enum"
            WHERE "status"::"text" = 'pending'
        `);

        await queryRunner.query(`
            UPDATE "bookings"
            SET "status" = 'cancelled'::"bookings_status_enum"
            WHERE "status"::"text" = 'declined'
        `);

        // Now proceed with enum type changes
        await queryRunner.query(`ALTER TYPE "public"."bookings_status_enum" RENAME TO "bookings_status_enum_old"`);
        await queryRunner.query(`CREATE TYPE "public"."bookings_status_enum" AS ENUM('approved', 'cancelled', 'completed')`);
        await queryRunner.query(`ALTER TABLE "bookings" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "bookings" ALTER COLUMN "status" TYPE "public"."bookings_status_enum" USING "status"::"text"::"public"."bookings_status_enum"`);
        await queryRunner.query(`ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'approved'`);
        await queryRunner.query(`DROP TYPE "public"."bookings_status_enum_old"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        // Revert enum type changes
        await queryRunner.query(`CREATE TYPE "public"."bookings_status_enum_old" AS ENUM('pending', 'approved', 'declined', 'cancelled', 'completed')`);
        await queryRunner.query(`ALTER TABLE "bookings" ALTER COLUMN "status" DROP DEFAULT`);
        await queryRunner.query(`ALTER TABLE "bookings" ALTER COLUMN "status" TYPE "public"."bookings_status_enum_old" USING "status"::"text"::"public"."bookings_status_enum_old"`);
        await queryRunner.query(`ALTER TABLE "bookings" ALTER COLUMN "status" SET DEFAULT 'pending'`);
        await queryRunner.query(`DROP TYPE "public"."bookings_status_enum"`);
        await queryRunner.query(`ALTER TYPE "public"."bookings_status_enum_old" RENAME TO "bookings_status_enum"`);

        // Note: Cannot revert the data migration (approved -> pending, cancelled -> declined)
        // as we don't know which were originally pending vs approved, or declined vs cancelled
    }

}
