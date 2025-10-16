import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { SubscriptionsService } from '../src/subscriptions/subscriptions.service';
import { StripeService } from '../src/stripe/stripe.service';
import { Repository } from 'typeorm';
import { UserSubscription } from '../src/subscriptions/entities/user-subscription.entity';
import { getRepositoryToken } from '@nestjs/typeorm';

async function syncExpiresAt() {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const subscriptionRepo = app.get<Repository<UserSubscription>>(
      getRepositoryToken(UserSubscription)
    );
    const stripeService = app.get(StripeService);

    // Get all subscriptions with Stripe subscription IDs
    const subscriptions = await subscriptionRepo.find({
      where: {},
    });

    console.log(`Found ${subscriptions.length} subscriptions to check`);

    let updated = 0;
    let skipped = 0;
    let errors = 0;

    for (const subscription of subscriptions) {
      try {
        if (!subscription.stripeSubscriptionId) {
          console.log(`Skipping subscription ${subscription.id} - no Stripe ID`);
          skipped++;
          continue;
        }

        // Fetch from Stripe
        const stripeSubscription = await stripeService.getSubscription(
          subscription.stripeSubscriptionId
        );

        const currentPeriodEnd = (stripeSubscription as any).current_period_end;

        if (currentPeriodEnd) {
          const expiresAt = new Date(currentPeriodEnd * 1000);
          subscription.expiresAt = expiresAt;
          await subscriptionRepo.save(subscription);

          console.log(
            `✅ Updated subscription ${subscription.id}: expiresAt = ${expiresAt.toISOString()}`
          );
          updated++;
        } else {
          console.log(
            `⚠️ No current_period_end for subscription ${subscription.id}`
          );
          skipped++;
        }
      } catch (error) {
        console.error(
          `❌ Error updating subscription ${subscription.id}:`,
          error.message
        );
        errors++;
      }
    }

    console.log(`\n=== Summary ===`);
    console.log(`Updated: ${updated}`);
    console.log(`Skipped: ${skipped}`);
    console.log(`Errors: ${errors}`);
    console.log(`Total: ${subscriptions.length}`);
  } catch (error) {
    console.error('Script failed:', error);
  } finally {
    await app.close();
  }
}

syncExpiresAt();
