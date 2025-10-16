import { AppDataSource } from '../src/data-source';
import { User } from '../src/users/entities/user.entity';
import { SubscriptionPlan, PlanLimit, UserSubscription } from '../src/subscriptions/entities';
import { UserRole } from '../src/users/enum/user.enum';
import { PlanType, SubscriptionStatus } from '../src/subscriptions/enum';
import { typeid } from 'typeid-js';
import { TYPEID_PREFIX } from '../src/common/constants/typeid-prefix.constant';

async function populateFreeSubscriptions() {
  try {
    console.log('🔄 Connecting to database...');
    await AppDataSource.initialize();
    console.log('✅ Database connected successfully');

    const userRepository = AppDataSource.getRepository(User);
    const subscriptionPlanRepository = AppDataSource.getRepository(SubscriptionPlan);
    const userSubscriptionRepository = AppDataSource.getRepository(UserSubscription);

    // Get the free plan
    console.log('🔍 Finding free plan...');
    const freePlan = await subscriptionPlanRepository.findOne({
      where: { planType: PlanType.FREE, isActive: true }
    });

    if (!freePlan) {
      console.error('❌ Free plan not found. Please run the subscription migration first.');
      process.exit(1);
    }

    console.log(`✅ Found free plan: ${freePlan.name} (${freePlan.id})`);

    // Get all users with OWNER role who don't have active subscriptions
    console.log('🔍 Finding owners without active subscriptions...');

    const ownersWithoutSubscriptions = await userRepository
      .createQueryBuilder('user')
      .leftJoin(
        'user_subscriptions',
        'sub',
        'sub.user_id = user.id AND sub.status = :status',
        { status: SubscriptionStatus.ACTIVE }
      )
      .where('user.role = :role', { role: UserRole.OWNER })
      .andWhere('sub.id IS NULL')
      .getMany();

    console.log(`📊 Found ${ownersWithoutSubscriptions.length} owners without active subscriptions`);

    if (ownersWithoutSubscriptions.length === 0) {
      console.log('✅ All owners already have active subscriptions!');
      await AppDataSource.destroy();
      return;
    }

    // Create free subscriptions for all owners without subscriptions
    console.log('🔄 Creating free subscriptions...');
    const subscriptionsToCreate: UserSubscription[] = [];

    for (const owner of ownersWithoutSubscriptions) {
      const subscription = userSubscriptionRepository.create({
        id: typeid(TYPEID_PREFIX.USER_SUBSCRIPTION || 'usersub').toUUID(),
        userId: owner.id,
        planId: freePlan.id,
        status: SubscriptionStatus.ACTIVE,
        billingCycle: 'monthly',
        startedAt: new Date(),
        expiresAt: null, // Free plan doesn't expire
      });

      subscriptionsToCreate.push(subscription);
      console.log(`  📝 Prepared subscription for owner: ${owner.email} (${owner.id})`);
    }

    // Batch insert all subscriptions
    console.log('💾 Saving subscriptions to database...');
    await userSubscriptionRepository.save(subscriptionsToCreate);

    console.log(`✅ Successfully created ${subscriptionsToCreate.length} free subscriptions!`);

    // Verify the results
    console.log('🔍 Verifying results...');
    const totalActiveSubscriptions = await userSubscriptionRepository.count({
      where: { status: SubscriptionStatus.ACTIVE }
    });

    const totalOwners = await userRepository.count({
      where: { role: UserRole.OWNER }
    });

    console.log(`📊 Summary:`);
    console.log(`  - Total owners: ${totalOwners}`);
    console.log(`  - Total active subscriptions: ${totalActiveSubscriptions}`);
    console.log(`  - New free subscriptions created: ${subscriptionsToCreate.length}`);

    await AppDataSource.destroy();
    console.log('✅ Database connection closed. Population complete!');

  } catch (error) {
    console.error('❌ Error populating free subscriptions:', error);
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
    process.exit(1);
  }
}

// Run the script
populateFreeSubscriptions();