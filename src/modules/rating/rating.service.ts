import { db } from '../../db/index.js';
import { ratings, courses, products, articles, workshops } from '../../db/schema/index.js';
import { eq, and, sql } from 'drizzle-orm';

export class RatingService {
    async get(targetType: string, targetId: string) {
        const [result] = await db
            .select({
                average: sql<number>`coalesce(avg(score), 0)`,
                count: sql<number>`count(*)`,
            })
            .from(ratings)
            .where(and(
                eq(ratings.targetType, targetType as any),
                eq(ratings.targetId, targetId),
            ));

        return {
            success: true,
            data: {
                average: Number(Number(result?.average || 0).toFixed(1)),
                count: Number(result?.count || 0),
            },
        };
    }

    async upsert(userId: string, body: { targetType: string; targetId: string; score: number }) {
        if (body.score < 1 || body.score > 5) {
            return { success: false, error: 'Score must be between 1 and 5' };
        }

        const [existing] = await db
            .select()
            .from(ratings)
            .where(and(
                eq(ratings.userId, userId),
                eq(ratings.targetType, body.targetType as any),
                eq(ratings.targetId, body.targetId),
            ))
            .limit(1);

        if (existing) {
            const [updated] = await db
                .update(ratings)
                .set({ score: body.score })
                .where(eq(ratings.id, existing.id))
                .returning();

            await this.syncRating(body.targetType, body.targetId);
            return { success: true, data: updated };
        }

        const [created] = await db
            .insert(ratings)
            .values({
                userId,
                targetType: body.targetType as any,
                targetId: body.targetId,
                score: body.score,
            })
            .returning();

        await this.syncRating(body.targetType, body.targetId);
        return { success: true, data: created };
    }

    // ── آپدیت میانگین امتیاز روی مدل اصلی ──
    private async syncRating(targetType: string, targetId: string) {
        const [result] = await db
            .select({
                average: sql<number>`coalesce(avg(score), 0)`,
                count: sql<number>`count(*)`,
            })
            .from(ratings)
            .where(and(
                eq(ratings.targetType, targetType as any),
                eq(ratings.targetId, targetId),
            ));

        const average = Number(Number(result?.average || 0).toFixed(2));
        const count = Number(result?.count || 0);

        if (targetType === 'course') {
            await db.update(courses)
                .set({ rating: average, ratingCount: count })
                .where(eq(courses.id, targetId));
        } else if (targetType === 'product') {
            await db.update(products)
                .set({ rating: average, ratingCount: count })
                .where(eq(products.id, targetId));
        } else if (targetType === 'article') {
            await db.update(articles)
                .set({ rating: average, ratingCount: count })
                .where(eq(articles.id, targetId));
        } else if (targetType === 'workshop') {
            await db.update(workshops)
                .set({ rating: average, ratingCount: count })
                .where(eq(workshops.id, targetId));
        }
    }
}