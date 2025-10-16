import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCascadeDeleteConstraints1735200000000
  implements MigrationInterface
{
  name = 'AddCascadeDeleteConstraints1735200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Drop existing foreign key constraints if they exist
    await queryRunner.query(`
      ALTER TABLE "bookings" 
      DROP CONSTRAINT IF EXISTS "FK_bookings_business_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "services" 
      DROP CONSTRAINT IF EXISTS "FK_services_business_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "availability" 
      DROP CONSTRAINT IF EXISTS "FK_availability_business_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "sub_accounts" 
      DROP CONSTRAINT IF EXISTS "FK_sub_accounts_business_id"
    `);

    // Add foreign key constraints with CASCADE DELETE
    await queryRunner.query(`
      ALTER TABLE "bookings" 
      ADD CONSTRAINT "FK_bookings_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id") 
      ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE "services" 
      ADD CONSTRAINT "FK_services_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id") 
      ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE "availability" 
      ADD CONSTRAINT "FK_availability_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id") 
      ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE "sub_accounts" 
      ADD CONSTRAINT "FK_sub_accounts_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id") 
      ON DELETE CASCADE
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop CASCADE constraints
    await queryRunner.query(`
      ALTER TABLE "bookings" 
      DROP CONSTRAINT IF EXISTS "FK_bookings_business_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "services" 
      DROP CONSTRAINT IF EXISTS "FK_services_business_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "availability" 
      DROP CONSTRAINT IF EXISTS "FK_availability_business_id"
    `);

    await queryRunner.query(`
      ALTER TABLE "sub_accounts" 
      DROP CONSTRAINT IF EXISTS "FK_sub_accounts_business_id"
    `);

    // Add back regular foreign key constraints (without CASCADE)
    await queryRunner.query(`
      ALTER TABLE "bookings" 
      ADD CONSTRAINT "FK_bookings_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id")
    `);

    await queryRunner.query(`
      ALTER TABLE "services" 
      ADD CONSTRAINT "FK_services_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id")
    `);

    await queryRunner.query(`
      ALTER TABLE "availability" 
      ADD CONSTRAINT "FK_availability_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id")
    `);

    await queryRunner.query(`
      ALTER TABLE "sub_accounts" 
      ADD CONSTRAINT "FK_sub_accounts_business_id" 
      FOREIGN KEY ("business_id") REFERENCES "businesses"("id")
    `);
  }
}
