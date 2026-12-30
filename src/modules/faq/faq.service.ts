import { db } from '../../db/index.js';
import { faqs } from '../../db/schema/index.js';
import { eq, and, isNull, or } from 'drizzle-orm';

export class FaqService {
    async list(targetType?: string, targetId?: string) {
        const activeCond = eq(faqs.isActive, true);

        // ── حالت ۱: بدون فیلتر — همه فعال‌ها ──
        if (!targetType) {
            const data = await db
                .select()
                .from(faqs)
                .where(activeCond)
                .orderBy(faqs.order);

            return { success: true, data };
        }

        // ── حالت ۲: general — فقط general ها ──
        if (targetType === 'general') {
            const data = await db
                .select()
                .from(faqs)
                .where(and(activeCond, eq(faqs.targetType, 'general')))
                .orderBy(faqs.order);

            return { success: true, data };
        }

        // ── حالت ۳: targetType خاص + targetId مشخص ──
        // خروجی: general + مشترک همه (targetId null) + مخصوص همین آیتم
        if (targetId) {
            const data = await db
                .select()
                .from(faqs)
                .where(and(
                    activeCond,
                    or(
                        eq(faqs.targetType, 'general'),
                        and(
                            eq(faqs.targetType, targetType as any),
                            isNull(faqs.targetId)
                        ),
                        and(
                            eq(faqs.targetType, targetType as any),
                            eq(faqs.targetId, targetId)
                        )
                    )
                ))
                .orderBy(faqs.order);

            return { success: true, data };
        }

        // ── حالت ۴: فقط targetType بدون targetId — سوالات مشترک اون نوع ──
        const data = await db
            .select()
            .from(faqs)
            .where(and(
                activeCond,
                eq(faqs.targetType, targetType as any),
                isNull(faqs.targetId)
            ))
            .orderBy(faqs.order);

        return { success: true, data };
    }

    // ── ادمین: لیست همه (فعال + غیرفعال) با فیلتر ──
    async listForAdmin(query: {
        targetType?: string;
        targetId?: string;
        isActive?: boolean;
    }) {
        const conditions = [];

        if (query.targetType) {
            conditions.push(eq(faqs.targetType, query.targetType as any));
        }
        if (query.targetId) {
            conditions.push(eq(faqs.targetId, query.targetId));
        }
        if (query.isActive !== undefined) {
            conditions.push(eq(faqs.isActive, query.isActive));
        }

        const where = conditions.length ? and(...conditions) : undefined;

        const data = await db
            .select()
            .from(faqs)
            .where(where)
            .orderBy(faqs.order);

        return { success: true, data };
    }

    async create(
        body: {
            question: string;
            answer: string;
            targetType: string;
            targetId?: string;
            order?: number;
        },
        projectId: string
    ) {
        const [created] = await db
            .insert(faqs)
            .values({
                projectId,
                question: body.question,
                answer: body.answer,
                targetType: body.targetType as any,
                targetId: body.targetId || null,
                order: body.order || 0,
            })
            .returning();

        return { success: true, data: created };
    }

    async update(
        id: string,
        body: Partial<{
            question: string;
            answer: string;
            targetType: string;
            targetId: string | null;
            order: number;
            isActive: boolean;
        }>
    ) {
        const [updated] = await db
            .update(faqs)
            .set({ ...body, updatedAt: new Date() } as any)
            .where(eq(faqs.id, id))
            .returning();

        if (!updated) return { success: false, error: 'FAQ not found' };
        return { success: true, data: updated };
    }

    async remove(id: string) {
        const [deleted] = await db.delete(faqs).where(eq(faqs.id, id)).returning();
        if (!deleted) return { success: false, error: 'FAQ not found' };
        return { success: true, message: 'FAQ deleted' };
    }
}