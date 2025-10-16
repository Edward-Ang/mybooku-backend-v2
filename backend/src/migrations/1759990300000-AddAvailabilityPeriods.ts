import { MigrationInterface, QueryRunner, Table, TableForeignKey } from 'typeorm';

export class AddAvailabilityPeriods1759990300000 implements MigrationInterface {
  name = 'AddAvailabilityPeriods1759990300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create availability_period table
    await queryRunner.createTable(
      new Table({
        name: 'availability_period',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
          },
          {
            name: 'availability_id',
            type: 'uuid',
            isNullable: false,
          },
          {
            name: 'open_time',
            type: 'time',
            isNullable: false,
          },
          {
            name: 'close_time',
            type: 'time',
            isNullable: false,
          },
          {
            name: 'spans_midnight',
            type: 'boolean',
            default: false,
          },
          {
            name: 'period_order',
            type: 'int',
            default: 0,
          },
        ],
      }),
      true,
    );

    // Add foreign key constraint
    await queryRunner.createForeignKey(
      'availability_period',
      new TableForeignKey({
        columnNames: ['availability_id'],
        referencedColumnNames: ['id'],
        referencedTableName: 'availability',
        onDelete: 'CASCADE',
      }),
    );

    // Create index on availability_id for faster lookups
    await queryRunner.query(
      `CREATE INDEX "IDX_availability_period_availability_id" ON "availability_period" ("availability_id")`,
    );

    // Migrate existing availability data to periods
    await queryRunner.query(`
      INSERT INTO availability_period (id, availability_id, open_time, close_time, spans_midnight, period_order)
      SELECT
        gen_random_uuid() as id,
        id as availability_id,
        open_time,
        close_time,
        CASE WHEN open_time >= close_time THEN true ELSE false END as spans_midnight,
        0 as period_order
      FROM availability
      WHERE is_closed = false AND open_time IS NOT NULL AND close_time IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop index
    await queryRunner.query(`DROP INDEX "IDX_availability_period_availability_id"`);

    // Drop foreign key
    const table = await queryRunner.getTable('availability_period');
    const foreignKey = table?.foreignKeys.find(
      (fk) => fk.columnNames.indexOf('availability_id') !== -1,
    );
    if (foreignKey) {
      await queryRunner.dropForeignKey('availability_period', foreignKey);
    }

    // Drop table
    await queryRunner.dropTable('availability_period');
  }
}
