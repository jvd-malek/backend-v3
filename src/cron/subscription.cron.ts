import { businessZone } from '../shared/business-time.js';
import cron from 'node-cron';
import { SubscriptionService } from '../modules/subscription/subscription.service.js';

const subscriptionService = new SubscriptionService();

// ── تنظیم cron job ──
// هر روز ساعت ۹ صبح
export function scheduleSubscription() {
  return cron.schedule('0 9 * * *', async () => {
    console.log('🔄 Checking expiring subscriptions...', new Date().toISOString());
    try {
      const result = await subscriptionService.checkExpiringSubscriptions();
      console.log(`✅ Expiring soon: ${result.data.expiringSoonCount}, Expired: ${result.data.expiredCount}`);
    } catch (error) {
      console.error('❌ Error checking subscriptions:', error);
    }
  }, { timezone: businessZone });
}
