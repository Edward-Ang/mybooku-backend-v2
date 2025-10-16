import { AppDataSource } from '../src/data-source';

async function checkDbSchema() {
  try {
    console.log('🔄 Connecting to database...');
    await AppDataSource.initialize();
    console.log('✅ Database connected successfully');

    // Check what columns exist in subscription_plans
    const columns = await AppDataSource.query(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'subscription_plans'
      ORDER BY ordinal_position
    `);

    console.log('📋 Subscription plans table columns:');
    columns.forEach((col: any) => {
      console.log(`  - ${col.column_name}: ${col.data_type}`);
    });

    // Check if user_subscriptions table exists
    const userSubsExists = await AppDataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'user_subscriptions'
      )
    `);

    console.log(`📋 User subscriptions table exists: ${userSubsExists[0].exists}`);

    if (userSubsExists[0].exists) {
      const userSubsCols = await AppDataSource.query(`
        SELECT column_name, data_type
        FROM information_schema.columns
        WHERE table_name = 'user_subscriptions'
        ORDER BY ordinal_position
      `);

      console.log('📋 User subscriptions table columns:');
      userSubsCols.forEach((col: any) => {
        console.log(`  - ${col.column_name}: ${col.data_type}`);
      });
    }

    // Check plan_limits table
    const planLimitsExists = await AppDataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'plan_limits'
      )
    `);

    console.log(`📋 Plan limits table exists: ${planLimitsExists[0].exists}`);

    await AppDataSource.destroy();
    console.log('✅ Schema check complete');

  } catch (error) {
    console.error('❌ Error checking schema:', error);
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
    process.exit(1);
  }
}

checkDbSchema();