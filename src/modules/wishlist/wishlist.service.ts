import { db } from '../../db/index.js';
import {
  wishlists,
  courses,
  articles,
  products,
  workshops,
} from '../../db/schema/index.js';
import { eq, and, inArray } from 'drizzle-orm';

export class WishlistService {

    private async resolveItems(targetType: string, targetIds: string[]) {
        if (!targetIds.length) return {};

        if (targetType === 'course') {
            const rows = await db
                .select({
                    id: courses.id,
                    title: courses.title,
                    slug: courses.slug,
                    thumbnail: courses.thumbnail,
                    price: courses.price,
                    isFree: courses.isFree,
                })
                .from(courses)
                .where(inArray(courses.id, targetIds));
            return Object.fromEntries(rows.map(r => [r.id, { ...r, type: 'course' }]));
        }

        if (targetType === 'article') {
            const rows = await db
                .select({
                    id: articles.id,
                    title: articles.title,
                    slug: articles.slug,
                    thumbnail: articles.thumbnail,
                })
                .from(articles)
                .where(inArray(articles.id, targetIds));
            return Object.fromEntries(rows.map(r => [r.id, { ...r, type: 'article' }]));
        }

        if (targetType === 'product') {
            const rows = await db
                .select({
                    id: products.id,
                    title: products.title,
                    slug: products.slug,
                    thumbnail: products.thumbnail,
                    price: products.price,
                })
                .from(products)
                .where(inArray(products.id, targetIds));
            return Object.fromEntries(rows.map(r => [r.id, { ...r, type: 'product' }]));
        }

        if (targetType === 'workshop') {
            const rows = await db
                .select({
                    id: workshops.id,
                    title: workshops.title,
                    slug: workshops.slug,
                    thumbnail: workshops.thumbnail,
                    price: workshops.price,
                })
                .from(workshops)
                .where(inArray(workshops.id, targetIds));
            return Object.fromEntries(rows.map(r => [r.id, { ...r, type: 'workshop' }]));
        }

        return {};
    }

    async list(userId: string, targetType?: string) {
        const conditions = [eq(wishlists.userId, userId)];
        if (targetType) conditions.push(eq(wishlists.targetType, targetType as any));

        const rows = await db
            .select()
            .from(wishlists)
            .where(and(...conditions))
            .orderBy(wishlists.createdAt);

        // ── گروه‌بندی بر اساس type ──
        const byType: Record<string, string[]> = {};
        for (const row of rows) {
            if (!byType[row.targetType]) byType[row.targetType] = [];
            byType[row.targetType].push(row.targetId);
        }

        const targetMaps: Record<string, Record<string, any>> = {};
        for (const [type, ids] of Object.entries(byType)) {
            targetMaps[type] = await this.resolveItems(type, ids);
        }

        const data = rows.map(row => ({
            ...row,
            item: targetMaps[row.targetType]?.[row.targetId] || null,
        }));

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