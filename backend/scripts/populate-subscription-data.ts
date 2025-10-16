import { AppDataSource } from '../src/data-source';
import { v4 as uuidv4 } from 'uuid';

async function populateSubscriptionData() {
  try {
    console.log('🔄 Connecting to database...');
    await AppDataSource.initialize();
    console.log('✅ Database connected successfully');

    // Check if subscription plans exist
    const planCount = await AppDataSource.query('SELECT COUNT(*) FROM subscription_plans');
    console.log(`📊 Current subscription plans count: ${planCount[0].count}`);

    if (parseInt(planCount[0].count) === 0) {
      console.log('📝 Inserting subscription plan data...');

      // Generate UUIDs for each plan
      const freeId = uuidv4();
      const proId = uuidv4();
      const enterpriseId = uuidv4();

      // Insert subscription plans
      await AppDataSource.query(`
        INSERT INTO subscription_plans (id, "planType", name, description, price_monthly, price_yearly, features, is_active, sort_order)
        VALUES
        ($1, 'free', 'Free Plan', 'Perfect for getting started with basic booking features', 0.00, 0.00, $2, true, 1),
        ($3, 'professional', 'Professional Plan', 'Advanced features for growing businesses', 20.00, 200.00, $4, true, 2),
        ($5, 'enterprise', 'Enterprise Plan', 'Complete solution for large organizations', 80.00, 800.00, $6, true, 3)
      `, [
        freeId, JSON.stringify(["BASIC_BOOKING","EMAIL_NOTIFICATIONS"]),
        proId, JSON.stringify(["BASIC_BOOKING","EMAIL_NOTIFICATIONS","PUSH_NOTIFICATIONS","ADVANCED_BOOKING","CUSTOM_FIELDS","BULK_OPERATIONS","ANALYTICS_BASIC"]),
        enterpriseId, JSON.stringify(["BASIC_BOOKING","EMAIL_NOTIFICATIONS","PUSH_NOTIFICATIONS","ADVANCED_BOOKING","CUSTOM_FIELDS","BULK_OPERATIONS","ANALYTICS_BASIC","ANALYTICS_ADVANCED","GOOGLE_CALENDAR_SYNC","CUSTOM_BRANDING","API_ACCESS","PRIORITY_SUPPORT","SUB_ACCOUNTS"])
      ]);

      // Insert plan limits for each plan
      const planIds = await AppDataSource.query('SELECT id, "planType" FROM subscription_plans');

      for (const plan of planIds) {
        let limits: Array<{limitType: string, limitValue: number | null}> = [];

        switch (plan.planType) {
          case 'free':
            limits = [
              { limitType: 'BUSINESSES_TOTAL', limitValue: 1 },
              { limitType: 'SERVICES_TOTAL', limitValue: 5 },
              { limitType: 'BOOKINGS_PER_MONTH', limitValue: 100 },
              { limitType: 'SUB_ACCOUNTS_TOTAL', limitValue: 0 }
            ];
            break;
          case 'professional':
            limits = [
              { limitType: 'BUSINESSES_TOTAL', limitValue: 1 },
              { limitType: 'SERVICES_TOTAL', limitValue: null },
              { limitType: 'BOOKINGS_PER_MONTH', limitValue: 600 },
              { limitType: 'SUB_ACCOUNTS_TOTAL', limitValue: 3 }
            ];
            break;
          case 'enterprise':
            limits = [
              { limitType: 'BUSINESSES_TOTAL', limitValue: 5 },
              { limitType: 'SERVICES_TOTAL', limitValue: null },
              { limitType: 'BOOKINGS_PER_MONTH', limitValue: null },
              { limitType: 'SUB_ACCOUNTS_TOTAL', limitValue: null }
            ];
            break;
        }

        for (const limit of limits) {
          await AppDataSource.query(`
            INSERT INTO plan_limits (id, plan_id, limit_type, limit_value)
            VALUES ($1, $2, $3, $4)
          `, [uuidv4(), plan.id, limit.limitType, limit.limitValue]);
        }
      }

      console.log('✅ Subscription plans and limits inserted successfully');
    } else {
      console.log('✅ Subscription plans already exist');
    }

    // Now populate user subscriptions for all owners
    console.log('🔍 Finding owners without active subscriptions...');

    const ownersWithoutSubs = await AppDataSource.query(`
      SELECT u.id, u.email
      FROM users u
      LEFT JOIN user_subscriptions us ON us.user_id = u.id AND us.status = 'active'
      WHERE u.role = 'owner' AND us.id IS NULL
    `);

    console.log(`📊 Found ${ownersWithoutSubs.length} owners without active subscriptions`);

    if (ownersWithoutSubs.length > 0) {
      const freePlanId = await AppDataSource.query(`
        SELECT id FROM subscription_plans WHERE "planType" = 'free'
      `);

      if (freePlanId.length === 0) {
        console.error('❌ Free plan not found');
        process.exit(1);
      }

      console.log('📝 Creating free subscriptions...');

      for (const owner of ownersWithoutSubs) {
        await AppDataSource.query(`
          INSERT INTO user_subscriptions (id, user_id, plan_id, status, billing_cycle, started_at)
          VALUES ($1, $2, $3, 'active', 'monthly', NOW())
        `, [uuidv4(), owner.id, freePlanId[0].id]);

        console.log(`  ✅ Created free subscription for: ${owner.email}`);
      }

      console.log(`🎉 Successfully created ${ownersWithoutSubs.length} free subscriptions!`);
    } else {
      console.log('✅ All owners already have active subscriptions');
    }

    // Summary
    const totalSubs = await AppDataSource.query('SELECT COUNT(*) FROM user_subscriptions WHERE status = $1', ['active']);
    const totalOwners = await AppDataSource.query('SELECT COUNT(*) FROM users WHERE role = $1', ['owner']);

    console.log(`📊 Final Summary:`);
    console.log(`  - Total owners: ${totalOwners[0].count}`);
    console.log(`  - Total active subscriptions: ${totalSubs[0].count}`);

    await AppDataSource.destroy();
    console.log('✅ Database connection closed. Setup complete!');

  } catch (error) {
    console.error('❌ Error during setup:', error);
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
    process.exit(1);
  }
}

populateSubscriptionData();