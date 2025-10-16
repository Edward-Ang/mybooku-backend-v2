import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBookingIndexes1703000000000 implements MigrationInterface {
  name = 'AddBookingIndexes1703000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Composite index for business_id + start_time (most common query pattern)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_business_start_time" 
      ON "bookings" ("business_id", "start_time")
    `);

    // Composite index for business_id + end_time (for today's upcoming queries)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_business_end_time" 
      ON "bookings" ("business_id", "end_time")
    `);

    // Composite index for business_id + start_time + end_time (for date range queries)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_business_time_range" 
      ON "bookings" ("business_id", "start_time", "end_time")
    `);

    // Index for status (for filtering by booking status)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_status" 
      ON "bookings" ("status")
    `);

    // Composite index for business_id + status (for status-specific queries)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_business_status" 
      ON "bookings" ("business_id", "status")
    `);

    // Index for service_id (for service-specific queries and overlap checks)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_service_id" 
      ON "bookings" ("service_id")
    `);

    // Composite index for service_id + start_time + end_time + status (for overlap checks)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_overlap_check" 
      ON "bookings" ("service_id", "business_id", "start_time", "end_time", "status")
    `);

    // Index for created_at (for ordering by creation date)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_created_at" 
      ON "bookings" ("created_at")
    `);

    // Partial index for active bookings (excluding cancelled)
    await queryRunner.query(`
      CREATE INDEX "IDX_bookings_active" 
      ON "bookings" ("business_id", "start_time", "end_time") 
      WHERE "status" != 'cancelled'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "IDX_bookings_active"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_created_at"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_overlap_check"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_service_id"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_business_status"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_status"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_business_time_range"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_business_end_time"`);
    await queryRunner.query(`DROP INDEX "IDX_bookings_business_start_time"`);
  }
}
