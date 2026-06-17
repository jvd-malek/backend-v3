import { db } from '../../db/index';
import { wishlists } from '../../db/schema/index';
import { eq, and } from 'drizzle-orm';

export class WishlistService {
    async list(userId: string, targetType?: string) {
        const conditions = [eq(wishlists.userId, userId)];
        if (targetType) conditions.push(eq(wishlists.targetType, targetType as any));

        const data = await db
            .select()
            .from(wishlists)
            .where(and(...conditions))
            .orderBy(wishlists.createdAt);

        return { success: true, data };
    }

    async toggle(userId: string, targetType: string, targetId: string) {
        const [existing] = await db
            .select()
            .from(wishlists)
            .where(and(
                eq(wishlists.userId, userId),
                eq(wishlists.targetType, targetType as any),
                eq(wishlists.targetId, targetId),
            ))
            .limit(1);

        if (existing) {
            await db.delete(wishlists).where(eq(wishlists.id, existing.id));
            return { success: true, data: { inWishlist: false }, message: 'Removed from wishlist' };
        }

        const [created] = await db
            .insert(wishlists)
            .values({ userId, targetType: targetType as any, targetId })
            .returning();

        return { success: true, data: { inWishlist: true, item: created }, message: 'Added to wishlist' };
    }
}