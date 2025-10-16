import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Migration to add database indexes for timezone-related queries only
 * Implements requirements 3.2, 3.3, 7.1, 7.2 for performance optimization
 */
export class AddTimezoneIndexesOnly1735600000000 implements MigrationInterface {
  name = 'AddTimezoneIndexesOnly1735600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Check if indexes already exist before creating them

    // Add index on businesses.time_zone for faster business timezone lookups
    const businessTimeZoneIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_business_time_zone'
    `);

    if (businessTimeZoneIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_business_time_zone" 
        ON "businesses" ("time_zone")
      `);
    }

    // Add index on users.time_zone for faster user timezone lookups
    const userTimeZoneIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_user_time_zone'
    `);

    if (userTimeZoneIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_user_time_zone" 
        ON "users" ("time_zone")
      `);
    }

    // Add composite index on bookings for timezone-aware queries
    const bookingsBusinessDateIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_bookings_business_date_timezone'
    `);

    if (bookingsBusinessDateIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_bookings_business_date_timezone" 
        ON "bookings" ("business_id", "start_time", "end_time")
      `);
    }

    // Add index on bookings.start_time for timezone conversion queries
    const bookingsStartTimeIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_bookings_start_time'
    `);

    if (bookingsStartTimeIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_bookings_start_time" 
        ON "bookings" ("start_time")
      `);
    }

    // Add index on bookings.end_time for timezone conversion queries
    const bookingsEndTimeIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_bookings_end_time'
    `);

    if (bookingsEndTimeIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_bookings_end_time" 
        ON "bookings" ("end_time")
      `);
    }

    // Add composite index on availability for timezone-aware availability queries
    const availabilityBusinessDayIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_availability_business_day'
    `);

    if (availabilityBusinessDayIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_availability_business_day" 
        ON "availability" ("business_id", "day_of_week", "is_closed")
      `);
    }

    // Check if timezone_preferences table exists before creating indexes
    const timezonePreferencesTableExists = await queryRunner.query(`
      SELECT 1 FROM information_schema.tables 
      WHERE table_name = 'timezone_preferences'
    `);

    if (timezonePreferencesTableExists.length > 0) {
      // Add index on timezone_preferences.user_id for user timezone preference lookups
      const tzPrefUserIdIndexExists = await queryRunner.query(`
        SELECT 1 FROM pg_indexes 
        WHERE indexname = 'IDX_timezone_preferences_user_id'
      `);

      if (tzPrefUserIdIndexExists.length === 0) {
        await queryRunner.query(`
          CREATE INDEX "IDX_timezone_preferences_user_id" 
          ON "timezone_preferences" ("user_id")
        `);
      }

      // Add index on timezone_preferences.session_id for session-based timezone lookups
      const tzPrefSessionIdIndexExists = await queryRunner.query(`
        SELECT 1 FROM pg_indexes 
        WHERE indexname = 'IDX_timezone_preferences_session_id'
      `);

      if (tzPrefSessionIdIndexExists.length === 0) {
        await queryRunner.query(`
          CREATE INDEX "IDX_timezone_preferences_session_id" 
          ON "timezone_preferences" ("session_id")
        `);
      }

      // Add composite index on timezone_preferences for efficient cleanup queries
      const tzPrefCreatedAtIndexExists = await queryRunner.query(`
        SELECT 1 FROM pg_indexes 
        WHERE indexname = 'IDX_timezone_preferences_created_at'
      `);

      if (tzPrefCreatedAtIndexExists.length === 0) {
        await queryRunner.query(`
          CREATE INDEX "IDX_timezone_preferences_created_at" 
          ON "timezone_preferences" ("created_at")
        `);
      }
    }

    // Add partial index on businesses for active businesses with timezones
    const businessesActiveWithTimezoneIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_businesses_active_with_timezone'
    `);

    if (businessesActiveWithTimezoneIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_businesses_active_with_timezone" 
        ON "businesses" ("id", "time_zone") 
        WHERE "is_active" = true AND "time_zone" IS NOT NULL
      `);
    }

    // Add partial index on users for active users with timezone preferences
    const usersActiveWithTimezoneIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_users_active_with_timezone'
    `);

    if (usersActiveWithTimezoneIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_users_active_with_timezone" 
        ON "users" ("id", "time_zone") 
        WHERE "time_zone" IS NOT NULL
      `);
    }

    // Add index for booking status and time range queries (useful for schedule calculations)
    const bookingsStatusTimeRangeIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_bookings_status_time_range'
    `);

    if (bookingsStatusTimeRangeIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_bookings_status_time_range" 
        ON "bookings" ("status", "start_time", "end_time")
      `);
    }

    // Add index for service-specific booking queries
    const bookingsServiceTimeIndexExists = await queryRunner.query(`
      SELECT 1 FROM pg_indexes 
      WHERE indexname = 'IDX_bookings_service_time'
    `);

    if (bookingsServiceTimeIndexExists.length === 0) {
      await queryRunner.query(`
        CREATE INDEX "IDX_bookings_service_time" 
        ON "bookings" ("service_id", "start_time", "status")
      `);
    }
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
