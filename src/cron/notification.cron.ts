import { businessZone } from '../shared/business-time.js';
import cron from 'node-cron';
import { db } from '../db/index.js';
import { notifications, notificationReads } from '../db/schema/index.js';
import { lt, and, sql } from 'drizzle-orm';

/**
 * حذف نوتیف‌های قدیمی
 * - نوتیف‌های خوانده شده: بعد از ۷ روز
 * - نوتیف‌های خوانده نشده: بعد از ۱۴ روز
 */
async function cleanupOldNotifications() {
    console.log('🧹 Cleaning up old notifications...', new Date().toISOString());

    try {
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const fourteenDaysAgo = new Date();
        fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

        // ── ۱. نوتیف‌های خوانده شده قدیمی‌تر از ۷ روز ──
        const readOld = await db
            .delete(notifications)
            .where(
                and(
                    lt(notifications.createdAt, sevenDaysAgo),
                    sql`EXISTS (SELECT 1 FROM ${notificationReads} WHERE ${notificationReads.notificationId} = ${notifications.id})`
                )
            )
            .returning({ id: notifications.id });

        // ── ۲. نوتیف‌های خوانده نشده قدیمی‌تر از ۱۴ روز ──
        const unreadOld = await db
            .delete(notifications)
            .where(
                and(
                    lt(notifications.createdAt, fourteenDaysAgo),
                    sql`NOT EXISTS (SELECT 1 FROM ${notificationReads} WHERE ${notificationReads.notificationId} = ${notifications.id})`
                )
            )
            .returning({ id: notifications.id });

        console.log(`✅ Deleted ${readOld.length} read old notifications (7+ days) + ${unreadOld.length} unread very old notifications (14+ days)`);
    } catch (error) {
        console.error('❌ Error cleaning up notifications:', error);
    }
}

// ── هر روز ساعت ۲ بامداد ──
export function scheduleNotification() {
  return cron.schedule('0 2 * * *', cleanupOldNotifications, { timezone: businessZone });
}
