import { db } from '../../db/index.js';
import { subscriptions, userSubscriptions, users } from '../../db/schema/index.js';
import { eq, and, gte, lte, sql, desc } from 'drizzle-orm';
import { sendNotification, NotificationTemplates } from '../../utils/notification.js';

interface CreateSubscriptionData {
    name: string;
    description?: string;
    price: number;
    durationDays: number;
    discountPercent?: number;
    projectId: string;
}

export class SubscriptionService {

    // ── Helpers for notifications ──
    private async notifySubscriptionActivated(userId: string, planName: string, projectId: string, userSubscriptionId: string) {
        await sendNotification({
            userId,
            projectId,
            ...NotificationTemplates.subscriptionActivated(planName),
            targetType: 'subscription',
            targetId: userSubscriptionId,
        });
    }

    private async notifySubscriptionRenewed(userId: string, planName: string, projectId: string, userSubscriptionId: string) {
        await sendNotification({
            userId,
            projectId,
            ...NotificationTemplates.subscriptionRenewed(planName),
            targetType: 'subscription',
            targetId: userSubscriptionId,
        });
    }

    private async notifySubscriptionExpiringSoon(userId: string, planName: string, days: number, projectId: string, userSubscriptionId: string) {
        await sendNotification({
            userId,
            projectId,
            ...NotificationTemplates.subscriptionExpiringSoon(planName, days),
            targetType: 'subscription',
            targetId: userSubscriptionId,
        });
    }

    private async notifySubscriptionExpired(userId: string, planName: string, projectId: string, userSubscriptionId: string) {
        await sendNotification({
            userId,
            projectId,
            ...NotificationTemplates.subscriptionExpired(planName),
            targetType: 'subscription',
            targetId: userSubscriptionId,
        });
    }

    // ── تابع برای بررسی و ارسال نوتیف انقضای اشتراک ──
    // این رو می‌تونی هر روز با یه cron job صدا بزنی
    async checkExpiringSubscriptions() {
        const now = new Date();
        const threeDaysLater = new Date();
        threeDaysLater.setDate(threeDaysLater.getDate() + 3);

        // اشتراک‌هایی که تا ۳ روز دیگه منقضی میشن
        const expiringSoon = await db
            .select({
                userSubscription: userSubscriptions,
                plan: subscriptions,
                user: { id: users.id, name: users.name },
            })
            .from(userSubscriptions)
            .leftJoin(subscriptions, eq(userSubscriptions.planId, subscriptions.id))
            .leftJoin(users, eq(userSubscriptions.userId, users.id))
            .where(and(
                eq(userSubscriptions.isActive, true),
                gte(userSubscriptions.endDate, now),
                lte(userSubscriptions.endDate, threeDaysLater),
            ));

        for (const item of expiringSoon) {
            // ── چک کن plan وجود داره ──
            if (!item.plan) continue;

            const daysLeft = Math.ceil(
                (item.userSubscription.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
            );

            await this.notifySubscriptionExpiringSoon(
                item.userSubscription.userId,
                item.plan.name,
                daysLeft,
                item.plan.projectId,
                item.userSubscription.id
            );
        }

        // اشتراک‌هایی که منقضی شدن
        const expired = await db
            .select({
                userSubscription: userSubscriptions,
                plan: subscriptions,
            })
            .from(userSubscriptions)
            .leftJoin(subscriptions, eq(userSubscriptions.planId, subscriptions.id))
            .where(and(
                eq(userSubscriptions.isActive, true),
                lte(userSubscriptions.endDate, now),
            ));

        for (const item of expired) {
            // ── چک کن plan وجود داره ──
            if (!item.plan) continue;

            // غیرفعال کردن اشتراک
            await db
                .update(userSubscriptions)
                .set({ isActive: false })
                .where(eq(userSubscriptions.id, item.userSubscription.id));

            await this.notifySubscriptionExpired(
                item.userSubscription.userId,
                item.plan.name,
                item.plan.projectId,
                item.userSubscription.id
            );
        }

        return {
            success: true,
            data: {
                expiringSoonCount: expiringSoon.filter(item => item.plan).length,
                expiredCount: expired.filter(item => item.plan).length,
            },
        };
    }

    async list(projectId: string, params?: { isActive?: boolean }) {
        const conditions = [eq(subscriptions.projectId, projectId)];

        if (params?.isActive !== undefined) {
            conditions.push(eq(subscriptions.isActive, params.isActive));
        }

        const data = await db
            .select()
            .from(subscriptions)
            .where(and(...conditions))
            .orderBy(subscriptions.price);

        return { success: true, data };
    }

    async create(body: CreateSubscriptionData) {
        const [created] = await db.insert(subscriptions).values(body).returning();
        return { success: true, data: created };
    }

    async update(id: string, projectId: string, body: Partial<CreateSubscriptionData & { isActive: boolean }>) {
        const [updated] = await db
            .update(subscriptions)
            .set({ ...body, updatedAt: new Date() })
            .where(and(eq(subscriptions.id, id), eq(subscriptions.projectId, projectId)))
            .returning();
        if (!updated) return { success: false, error: 'Subscription plan not found' };
        return { success: true, data: updated };
    }

    async remove(id: string, projectId: string) {
        const [deleted] = await db.delete(subscriptions).where(and(eq(subscriptions.id, id), eq(subscriptions.projectId, projectId))).returning();
        if (!deleted) return { success: false, error: 'Subscription plan not found' };
        return { success: true, message: 'Subscription plan deleted' };
    }

    // ── تابع برای فعال‌سازی اشتراک کاربر (توسط order.service استفاده میشه) ──
    async activateUserSubscription(
        userId: string,
        planId: string,
        paidPrice: number,
        projectId: string
    ) {
        const [plan] = await db
            .select()
            .from(subscriptions)
            .where(eq(subscriptions.id, planId))
            .limit(1);

        if (!plan) {
            return { success: false, error: 'Subscription plan not found' };
        }

        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(endDate.getDate() + plan.durationDays);

        const [userSubscription] = await db
            .insert(userSubscriptions)
            .values({
                userId,
                planId,
                paidPrice,
                startDate,
                endDate,
                isActive: true,
            })
            .returning();

        // ── نوتیف فعال‌سازی ──
        await this.notifySubscriptionActivated(userId, plan.name, projectId, userSubscription.id);

        return { success: true, data: userSubscription };
    }

    // ── تابع برای تمدید اشتراک ──
    async renewUserSubscription(
        userSubscriptionId: string,
        paidPrice: number,
        projectId: string
    ) {
        const [existing] = await db
            .select({
                userSubscription: userSubscriptions,
                plan: subscriptions,
            })
            .from(userSubscriptions)
            .leftJoin(subscriptions, eq(userSubscriptions.planId, subscriptions.id))
            .where(eq(userSubscriptions.id, userSubscriptionId))
            .limit(1);

        if (!existing) {
            return { success: false, error: 'User subscription not found' };
        }

        // ── چک کن plan وجود داره ──
        if (!existing.plan) {
            return { success: false, error: 'Subscription plan not found' };
        }

        const newEndDate = new Date(existing.userSubscription.endDate);
        newEndDate.setDate(newEndDate.getDate() + existing.plan.durationDays);

        const [updated] = await db
            .update(userSubscriptions)
            .set({
                endDate: newEndDate,
                paidPrice,
                isActive: true,
            })
            .where(eq(userSubscriptions.id, userSubscriptionId))
            .returning();

        // ── نوتیف تمدید ──
        await this.notifySubscriptionRenewed(
            existing.userSubscription.userId,
            existing.plan.name,
            projectId,
            userSubscriptionId
        );

        return { success: true, data: updated };
    }

    async getMySubscriptions(userId: string, projectId: string) {
        const data = await db
            .select({
                id: userSubscriptions.id,
                planId: userSubscriptions.planId,
                paidPrice: userSubscriptions.paidPrice,
                startDate: userSubscriptions.startDate,
                endDate: userSubscriptions.endDate,
                isActive: userSubscriptions.isActive,
                createdAt: userSubscriptions.createdAt,
                plan: {
                    id: subscriptions.id,
                    name: subscriptions.name,
                    description: subscriptions.description,
                    price: subscriptions.price,
                    durationDays: subscriptions.durationDays,
                    discountPercent: subscriptions.discountPercent,
                },
            })
            .from(userSubscriptions)
            .leftJoin(subscriptions, eq(userSubscriptions.planId, subscriptions.id))
            .where(and(
                eq(userSubscriptions.userId, userId),
                eq(subscriptions.projectId, projectId)
            ))
            .orderBy(desc(userSubscriptions.createdAt));

        return { success: true, data };
    }
}