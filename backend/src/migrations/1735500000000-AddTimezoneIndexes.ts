import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration to add database indexes for timezone-related queries
 * Implements requirements 3.2, 3.3, 7.1, 7.2 for performance optimization
 */
export class AddTimezoneIndexes1735500000000 implements MigrationInterface {
  name = 'AddTimezoneIndexes1735500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Add index on businesses.time_zone for faster business timezone lookups
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_business_time_zone" 
      ON "businesses" ("time_zone")
    `);

    // Add index on users.time_zone for faster user timezone lookups
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_user_time_zone" 
      ON "users" ("time_zone")
    `);

    // Add composite index on bookings for timezone-aware queries
    // This helps with queries that filter by business_id and date ranges
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bookings_business_date_timezone" 
      ON "bookings" ("business_id", "start_time", "end_time")
    `);

    // Add index on bookings.start_time for timezone conversion queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bookings_start_time" 
      ON "bookings" ("start_time")
    `);

    // Add index on bookings.end_time for timezone conversion queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bookings_end_time" 
      ON "bookings" ("end_time")
    `);

    // Add composite index on availability for timezone-aware availability queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_availability_business_day" 
      ON "availability" ("business_id", "day_of_week", "is_closed")
    `);

    // Add index on timezone_preferences.user_id for user timezone preference lookups
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_timezone_preferences_user_id" 
      ON "timezone_preferences" ("user_id")
    `);

    // Add index on timezone_preferences.session_id for session-based timezone lookups
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_timezone_preferences_session_id" 
      ON "timezone_preferences" ("session_id")
    `);

    // Add composite index on timezone_preferences for efficient cleanup queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_timezone_preferences_created_at" 
      ON "timezone_preferences" ("created_at")
    `);

    // Add partial index on businesses for active businesses with timezones
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_businesses_active_with_timezone" 
      ON "businesses" ("id", "time_zone") 
      WHERE "is_active" = true AND "time_zone" IS NOT NULL
    `);

    // Add partial index on users for active users with timezone preferences
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_active_with_timezone" 
      ON "users" ("id", "time_zone") 
      WHERE "time_zone" IS NOT NULL
    `);

    // Add index for booking status and time range queries (useful for schedule calculations)
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bookings_status_time_range" 
      ON "bookings" ("status", "start_time", "end_time")
    `);

    // Add index for service-specific booking queries
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bookings_service_time" 
      ON "bookings" ("service_id", "start_time", "status")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop all the indexes created in the up method
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_business_time_zone"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_time_zone"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_bookings_business_date_timezone"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bookings_start_time"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bookings_end_time"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_availability_business_day"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_timezone_preferences_user_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_timezone_preferences_session_id"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_timezone_preferences_created_at"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_businesses_active_with_timezone"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_users_active_with_timezone"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_bookings_status_time_range"`,
    );
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bookings_service_time"`);
  }
}
