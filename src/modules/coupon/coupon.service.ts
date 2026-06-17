import { db } from '../../db/index';
import { coupons, couponUsages } from '../../db/schema/index';
import { eq, and } from 'drizzle-orm';

export class CouponService {
    async validate(code: string, userId: string, targetType?: string, targetId?: string) {
        const [coupon] = await db
            .select()
            .from(coupons)
            .where(and(eq(coupons.code, code), eq(coupons.isActive, true)))
            .limit(1);

        if (!coupon) return { success: false, error: 'Invalid or inactive coupon' };

        if (coupon.expiresAt && coupon.expiresAt < new Date()) {
            return { success: false, error: 'Coupon has expired' };
        }

        if (coupon.maxUses && (coupon.usedCount ?? 0) >= coupon.maxUses) {
            return { success: false, error: 'Coupon usage limit reached' };
        }

        // چک یکبار استفاده per user
        const [alreadyUsed] = await db
            .select()
            .from(couponUsages)
            .where(and(eq(couponUsages.couponId, coupon.id), eq(couponUsages.userId, userId)))
            .limit(1);

        if (alreadyUsed) return { success: false, error: 'You have already used this coupon' };

        // چک targetType
        if (coupon.targetType !== 'all') {
            if (coupon.targetType !== targetType) {
                return { success: false, error: 'Coupon is not valid for this item type' };
            }
            if (coupon.targetId && coupon.targetId !== targetId) {
                return { success: false, error: 'Coupon is not valid for this item' };
            }
        }

        // چک userId — اگه کوپن برای یوزر خاصه
        if (coupon.userId && coupon.userId !== userId) {
            return { success: false, error: 'This coupon is not valid for your account' };
        }

        return { success: true, data: { couponId: coupon.id, discountPercent: coupon.discountPercent } };
    }

    async create(body: { code: string; discountPercent: number; userId?: string; targetType?: string; targetId?: string; maxUses?: number; expiresAt?: string }) {
        const [coupon] = await db
            .insert(coupons)
            .values({
                code: body.code,
                discountPercent: body.discountPercent,
                userId: body.userId || null,
                targetType: (body.targetType as any) || 'all',
                targetId: body.targetId || null,
                maxUses: body.maxUses || null,
                expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
            })
            .returning();

        return { success: true, data: coupon };
    }

    async list() {
        const data = await db.select().from(coupons).orderBy(coupons.createdAt);
        return { success: true, data };
    }

    async update(id: string, body: Partial<{ isActive: boolean; maxUses: number; expiresAt: string }>) {
        const [updated] = await db
            .update(coupons)
            .set({
                ...body,
                expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined,
                updatedAt: new Date(),
            })
            .where(eq(coupons.id, id))
            .returning();

        if (!updated) return { success: false, error: 'Coupon not found' };
        return { success: true, data: updated };
    }

    async remove(id: string) {
        const [deleted] = await db.delete(coupons).where(eq(coupons.id, id)).returning();
        if (!deleted) return { success: false, error: 'Coupon not found' };
        return { success: true, message: 'Coupon deleted' };
    }
}