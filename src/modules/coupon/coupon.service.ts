import { db } from '../../db/index.js';
import { coupons, couponUsages, users, orders } from '../../db/schema/index.js';
import { eq, and, sql, desc } from 'drizzle-orm';
import { sendNotification, broadcastNotification, NotificationTemplates } from '../../utils/notification.js';

export class CouponService {

    // ── Helpers for notifications ──
    private async notifyCouponCreated(coupon: any, projectId: string) {
        if (coupon.userId) {
            await sendNotification({
                userId: coupon.userId,
                projectId,
                ...NotificationTemplates.couponCreated(coupon.code, coupon.discountValue),
                targetType: 'coupon',
                targetId: coupon.id,
            });
        } else {
            await broadcastNotification({
                projectId,
                ...NotificationTemplates.couponCreated(coupon.code, coupon.discountValue),
                targetType: 'coupon',
                targetId: coupon.id,
            });

            const admins = await db
                .select({ id: users.id })
                .from(users)
                .where(eq(users.role, 'admin'));

            for (const admin of admins) {
                await sendNotification({
                    userId: admin.id,
                    projectId,
                    title: '🎁 کوپن جدید ساخته شد',
                    body: `کوپن ${coupon.code} با ${coupon.discountValue}${coupon.discountType === 'percent' ? '%' : ' تومان'} تخفیف ساخته شد.`,
                    type: 'coupon',
                    targetType: 'coupon',
                    targetId: coupon.id,
                });
            }
        }
    }

    private async notifyCouponUsed(coupon: any, userId: string, projectId: string) {
        await sendNotification({
            userId,
            projectId,
            ...NotificationTemplates.couponUsed(coupon.code),
            targetType: 'coupon',
            targetId: coupon.id,
        });

        const [user] = await db
            .select({ name: users.name })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1);

        const admins = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, 'admin'));

        for (const admin of admins) {
            await sendNotification({
                userId: admin.id,
                projectId,
                ...NotificationTemplates.couponUsedForAdmin(coupon.code, user?.name || 'کاربر'),
                targetType: 'coupon',
                targetId: coupon.id,
            });
        }
    }

    async notifyCouponUsage(couponId: string, userId: string, projectId: string) {
        const [coupon] = await db
            .select()
            .from(coupons)
            .where(eq(coupons.id, couponId))
            .limit(1);

        if (coupon) {
            await this.notifyCouponUsed(coupon, userId, projectId);
        }
    }

    // ── چک کردن شرایط کاربر ──
    public async checkUserConditions(
        userId: string,
        conditions: {
            minPurchase?: number | null;
            maxPurchase?: number | null;
            minOrderCount?: number | null;
            maxOrderCount?: number | null;
            daysSinceLastOrder?: number | null;
            firstOrderOnly?: boolean;
        }
    ): Promise<{ success: boolean; message?: string }> {
        // ── دریافت اطلاعات کاربر ──
        const [user] = await db
            .select({ totalPurchase: users.totalPurchase })
            .from(users)
            .where(eq(users.id, userId))
            .limit(1);

        if (!user) {
            return { success: false, message: 'User not found' };
        }

        // ── تعداد سفارشات کاربر ──
        const [orderCount] = await db
            .select({ count: sql<number>`count(*)` })
            .from(orders)
            .where(and(
                eq(orders.userId, userId),
                eq(orders.status, 'paid')
            ));

        const totalOrders = Number(orderCount?.count || 0);

        // ── آخرین سفارش کاربر ──
        const [lastOrder] = await db
            .select({ createdAt: orders.createdAt })
            .from(orders)
            .where(and(
                eq(orders.userId, userId),
                eq(orders.status, 'paid')
            ))
            .orderBy(desc(orders.createdAt))
            .limit(1);

        const daysSinceLastOrder = lastOrder
            ? Math.floor((Date.now() - new Date(lastOrder.createdAt).getTime()) / (1000 * 60 * 60 * 24))
            : null;

        // ── بررسی شرایط ──
        if (conditions.minPurchase && (user.totalPurchase ?? 0) < conditions.minPurchase) {
            return { success: false, message: `حداقل خرید ${conditions.minPurchase.toLocaleString('fa-IR')} تومان لازم است` };
        }

        if (conditions.maxPurchase && (user.totalPurchase ?? 0) > conditions.maxPurchase) {
            return { success: false, message: `حداکثر خرید مجاز ${conditions.maxPurchase.toLocaleString('fa-IR')} تومان است` };
        }

        if (conditions.minOrderCount && totalOrders < conditions.minOrderCount) {
            return { success: false, message: `حداقل ${conditions.minOrderCount} سفارش لازم است` };
        }

        if (conditions.maxOrderCount && totalOrders > conditions.maxOrderCount) {
            return { success: false, message: `حداکثر ${conditions.maxOrderCount} سفارش مجاز است` };
        }

        if (conditions.daysSinceLastOrder && daysSinceLastOrder !== null && daysSinceLastOrder > conditions.daysSinceLastOrder) {
            return { success: false, message: `آخرین سفارش شما بیش از ${conditions.daysSinceLastOrder} روز پیش بوده است` };
        }

        if (conditions.firstOrderOnly && totalOrders > 0) {
            return { success: false, message: 'این کوپن فقط برای اولین خرید معتبر است' };
        }

        return { success: true };
    }

    // ── اعتبارسنجی کوپن ──
    async validate(
        code: string,
        projectId: string,
        userId: string,
        targetType?: string,
        targetId?: string
    ) {
        const [coupon] = await db
            .select()
            .from(coupons)
            .where(and(
                eq(coupons.code, code),
                eq(coupons.isActive, true),
                eq(coupons.projectId, projectId)
            ))
            .limit(1);

        if (!coupon) {
            return { success: false, error: 'Invalid or inactive coupon' };
        }

        // ── چک تاریخ انقضا ──
        if (coupon.expiresAt && coupon.expiresAt < new Date()) {
            return { success: false, error: 'Coupon has expired' };
        }

        // ── چک استفاده کل ──
        if (coupon.maxUses && (coupon.usedCount ?? 0) >= coupon.maxUses) {
            return { success: false, error: 'Coupon usage limit reached' };
        }

        // ── چک استفاده کاربر ──
        const [userUsage] = await db
            .select({ count: sql<number>`count(*)` })
            .from(couponUsages)
            .where(and(
                eq(couponUsages.couponId, coupon.id),
                eq(couponUsages.userId, userId)
            ));

        const userUsageCount = Number(userUsage?.count || 0);

        if (coupon.maxUsesPerUser && userUsageCount >= coupon.maxUsesPerUser) {
            return { success: false, error: `You have already used this coupon ${userUsageCount} time(s)` };
        }

        // ── چک شرایط کاربر ──
        if (coupon.conditions) {
            const conditionsCheck = await this.checkUserConditions(userId, coupon.conditions);
            if (!conditionsCheck.success) {
                return { success: false, error: conditionsCheck.message };
            }
        }

        // ── چک targetType ──
        if (coupon.targetType !== 'all') {
            if (coupon.targetType !== targetType) {
                return { success: false, error: 'Coupon is not valid for this item type' };
            }
            if (coupon.targetId && coupon.targetId !== targetId) {
                return { success: false, error: 'Coupon is not valid for this item' };
            }
        }

        // ── چک userId ──
        if (coupon.userId && coupon.userId !== userId) {
            return { success: false, error: 'This coupon is not valid for your account' };
        }

        return {
            success: true,
            data: {
                couponId: coupon.id,
                discountType: coupon.discountType,
                discountValue: coupon.discountValue,
            },
        };
    }

    // ── محاسبه قیمت نهایی با تخفیف ──
    calculateDiscountedPrice(
        originalPrice: number,
        discountType: 'percent' | 'fixed',
        discountValue: number
    ): number {
        if (discountType === 'percent') {
            return Math.round(originalPrice - (originalPrice * discountValue / 100));
        } else {
            return Math.max(0, originalPrice - discountValue);
        }
    }

    // ── ایجاد کوپن ──
    async create(
        projectId: string,
        body: {
            code: string;
            discountType: 'percent' | 'fixed';
            discountValue: number;
            userId?: string | null;
            targetType?: string;
            targetId?: string | null;
            maxUses?: number;
            maxUsesPerUser?: number;
            expiresAt?: string;
            conditions?: {
                minPurchase?: number;
                maxPurchase?: number;
                minOrderCount?: number;
                maxOrderCount?: number;
                daysSinceLastOrder?: number;
                firstOrderOnly?: boolean;
            };
            description?: string;
        }
    ) {
        // ── چک تکراری کد ──
        const [existing] = await db
            .select()
            .from(coupons)
            .where(and(
                eq(coupons.code, body.code.toUpperCase()),
                eq(coupons.projectId, projectId)
            ))
            .limit(1);

        if (existing) {
            return { success: false, error: 'این کد کوپن قبلاً استفاده شده' };
        }

        const [coupon] = await db
            .insert(coupons)
            .values({
                code: body.code.toUpperCase(),
                discountType: body.discountType,
                discountValue: body.discountValue,
                userId: body.userId || null,
                targetType: (body.targetType as any) || 'all',
                targetId: body.targetId || null,
                maxUses: body.maxUses || null,
                maxUsesPerUser: body.maxUsesPerUser || 1,
                expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
                conditions: body.conditions || {
                    minPurchase: null,
                    maxPurchase: null,
                    minOrderCount: null,
                    maxOrderCount: null,
                    daysSinceLastOrder: null,
                    firstOrderOnly: false,
                },
                description: body.description || null,
                projectId,
            })
            .returning();

        await this.notifyCouponCreated(coupon, projectId);

        return { success: true, data: coupon };
    }

    // ── لیست کوپن‌ها ──
    async list(
        projectId: string,
        filters?: {
            isActive?: boolean;
            code?: string;
            page?: number;
            limit?: number;
        }
    ) {
        const page = filters?.page || 1;
        const limit = filters?.limit || 20;
        const offset = (page - 1) * limit;

        const conditions = [eq(coupons.projectId, projectId)];

        if (filters?.isActive !== undefined) {
            conditions.push(eq(coupons.isActive, filters.isActive));
        }
        if (filters?.code) {
            conditions.push(sql`${coupons.code} ILIKE ${`%${filters.code}%`}`);
        }

        const where = and(...conditions);

        const [data, countResult] = await Promise.all([
            db
                .select()
                .from(coupons)
                .where(where)
                .orderBy(desc(coupons.createdAt))
                .limit(limit)
                .offset(offset),
            db
                .select({ count: sql<number>`count(*)` })
                .from(coupons)
                .where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);

        return {
            success: true,
            data,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    // ── بروزرسانی کوپن ──
    async update(
        id: string,
        projectId: string,
        body: Partial<{
            code: string;
            discountType: 'percent' | 'fixed';
            discountValue: number;
            userId?: string | null;
            isActive: boolean;
            maxUses: number;
            maxUsesPerUser: number;
            expiresAt: string | null;
            conditions: {
                minPurchase?: number;
                maxPurchase?: number;
                minOrderCount?: number;
                maxOrderCount?: number;
                daysSinceLastOrder?: number;
                firstOrderOnly?: boolean;
            };
            description: string;
        }>
    ) {
        // ── چک تکراری کد (اگه کد عوض شده) ──
        if (body.code) {
            const [existing] = await db
                .select()
                .from(coupons)
                .where(and(
                    eq(coupons.code, body.code.toUpperCase()),
                    eq(coupons.projectId, projectId)
                ))
                .limit(1);

            if (existing && existing.id !== id) {
                return { success: false, error: 'این کد کوپن قبلاً استفاده شده' };
            }
        }

        // ── آماده‌سازی داده ──
        const updateData: any = {
            ...body,
            updatedAt: new Date(),
        };

        // ── نرمال‌سازی کد ──
        if (body.code) {
            updateData.code = body.code.toUpperCase();
        }

        // ── تبدیل تاریخ ──
        if (body.expiresAt !== undefined) {
            updateData.expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
        }

        const [updated] = await db
            .update(coupons)
            .set(updateData)
            .where(and(eq(coupons.id, id), eq(coupons.projectId, projectId)))
            .returning();

        if (!updated) {
            return { success: false, error: 'Coupon not found' };
        }

        return { success: true, data: updated };
    }

    // ── حذف کوپن ──
    async remove(id: string, projectId: string) {
        const [deleted] = await db
            .delete(coupons)
            .where(and(eq(coupons.id, id), eq(coupons.projectId, projectId)))
            .returning();

        if (!deleted) {
            return { success: false, error: 'Coupon not found' };
        }

        return { success: true, message: 'Coupon deleted' };
    }
}