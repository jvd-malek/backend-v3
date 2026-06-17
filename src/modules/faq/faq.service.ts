import { db } from '../../db/index';
import { faqs } from '../../db/schema/index';
import { eq, and, isNull } from 'drizzle-orm';

export class FaqService {
    async list(targetType?: string, targetId?: string) {
        const conditions = [eq(faqs.isActive, true)];

        if (targetType) {
            conditions.push(eq(faqs.targetType, targetType as any));
            if (targetId) {
                conditions.push(eq(faqs.targetId, targetId));
            } else {
                conditions.push(isNull(faqs.targetId));
            }
        }

        const data = await db
            .select()
            .from(faqs)
            .where(and(...conditions))
            .orderBy(faqs.order);

        return { success: true, data };
    }

    async create(body: { question: string; answer: string; targetType: string; targetId?: string; order?: number }) {
        const [created] = await db
            .insert(faqs)
            .values({
                question: body.question,
                answer: body.answer,
                targetType: body.targetType as any,
                targetId: body.targetId || null,
                order: body.order || 0,
            })
            .returning();

        return { success: true, data: created };
    }

    async update(id: string, body: Partial<{ question: string; answer: string; order: number; isActive: boolean }>) {
        const [updated] = await db
            .update(faqs)
            .set({ ...body, updatedAt: new Date() })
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