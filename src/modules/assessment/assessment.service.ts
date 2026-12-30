import { db } from '../../db/index.js';
import { assessments, users } from '../../db/schema/index.js';
import { eq, and, desc, sql } from 'drizzle-orm';
import { sendNotification } from '../../utils/notification.js';

export interface CreateAssessmentData {
    userId: string;
    projectId: string;
    fullName: string;
    phone: string;
    description?: string;
    handwritingImage: string;
}

export class AssessmentService {

    // ── چک کردن سهم رایگان ──
    async checkFreeSlot(userId: string, projectId: string) {
        const [existing] = await db
            .select()
            .from(assessments)
            .where(and(
                eq(assessments.userId, userId),
                eq(assessments.projectId, projectId),
                eq(assessments.isFree, true),
                eq(assessments.usedFreeSlot, true)
            ))
            .limit(1);

        return {
            hasFreeSlot: !existing,
            message: existing ? 'شما قبلاً از سهم رایگان خود استفاده کرده‌اید' : undefined,
        };
    }

    // ── ایجاد ارزیابی ──
    async create(data: CreateAssessmentData) {
        // ── چک سهم رایگان ──
        const freeSlot = await this.checkFreeSlot(data.userId, data.projectId);
        if (!freeSlot.hasFreeSlot) {
            return { success: false, error: freeSlot.message };
        }

        const [assessment] = await db
            .insert(assessments)
            .values({
                userId: data.userId,
                projectId: data.projectId,
                fullName: data.fullName,
                phone: data.phone,
                description: data.description,
                handwritingImage: data.handwritingImage,
                isFree: true,
                usedFreeSlot: true,
                expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // ۷ روز
            })
            .returning();

        const admins = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, 'admin'));

        for (const admin of admins) {
            await sendNotification({
                userId: admin.id,
                projectId: data.projectId,
                title: '📝 درخواست ارزیابی جدید',
                body: `کاربر ${data.fullName} یک درخواست ارزیابی جدید ثبت کرده است.`,
                type: 'system',
                targetType: 'assessment',
                targetId: assessment.id,
            });
        }

        return { success: true, data: assessment };
    }

    // ── دریافت ارزیابی‌های کاربر ──
    async getMyAssessments(userId: string, projectId: string) {
        const data = await db
            .select()
            .from(assessments)
            .where(and(
                eq(assessments.userId, userId),
                eq(assessments.projectId, projectId)
            ))
            .orderBy(desc(assessments.createdAt));

        return { success: true, data };
    }

    // ── دریافت یک ارزیابی ──
    async getById(id: string, userId?: string) {
        const conditions = [eq(assessments.id, id)];
        if (userId) {
            conditions.push(eq(assessments.userId, userId));
        }

        const [assessment] = await db
            .select()
            .from(assessments)
            .where(and(...conditions))
            .limit(1);

        if (!assessment) {
            return { success: false, error: 'Assessment not found' };
        }

        return { success: true, data: assessment };
    }

    // ── لیست ارزیابی‌ها (ادمین) ──
    async list(projectId: string, filters?: { status?: string; page?: number; limit?: number }) {
        const page = filters?.page || 1;
        const limit = filters?.limit || 10;
        const offset = (page - 1) * limit;

        const conditions = [eq(assessments.projectId, projectId)];
        if (filters?.status) {
            conditions.push(eq(assessments.status, filters.status as any));
        }

        const where = and(...conditions);

        const [data, countResult] = await Promise.all([
            db
                .select()
                .from(assessments)
                .where(where)
                .orderBy(desc(assessments.submittedAt))
                .limit(limit)
                .offset(offset),
            db
                .select({ count: sql<number>`count(*)` })
                .from(assessments)
                .where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);

        return {
            success: true,
            data,
            meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
        };
    }

    // ── بروزرسانی وضعیت (ادمین) ──
    async updateStatus(id: string, projectId: string, status: 'pending' | 'reviewing' | 'completed' | 'cancelled') {
        const [updated] = await db
            .update(assessments)
            .set({
                status,
                reviewedAt: status === 'completed' ? new Date() : undefined,
                updatedAt: new Date(),
            })
            .where(and(eq(assessments.id, id), eq(assessments.projectId, projectId)))
            .returning();

        if (!updated) {
            return { success: false, error: 'Assessment not found' };
        }

        // ── نوتیف به کاربر ──
        if (status === 'completed') {
            await sendNotification({
                userId: updated.userId,
                projectId,
                title: '✅ نتیجه ارزیابی شما آماده است',
                body: 'نتیجه ارزیابی دستخط شما توسط استاد بررسی شد. لطفاً وارد پنل کاربری خود شوید.',
                type: 'system',
                targetType: 'assessment',
                targetId: updated.id,
            });
        }

        return { success: true, data: updated };
    }

    // ── ثبت نتیجه (ادمین) ──
    async addResult(
        id: string,
        projectId: string,
        result: {
            text: string;
            file?: string;
            score?: number;
        }
    ) {
        const [updated] = await db
            .update(assessments)
            .set({
                result,
                status: 'completed',
                reviewedAt: new Date(),
                updatedAt: new Date(),
            })
            .where(and(eq(assessments.id, id), eq(assessments.projectId, projectId)))
            .returning();

        if (!updated) {
            return { success: false, error: 'Assessment not found' };
        }

        // ── نوتیف به کاربر ──
        await sendNotification({
            userId: updated.userId,
            projectId,
            title: '✅ نتیجه ارزیابی شما آماده است',
            body: 'نتیجه ارزیابی دستخط شما توسط استاد بررسی شد. لطفاً وارد پنل کاربری خود شوید.',
            type: 'system',
            targetType: 'assessment',
            targetId: updated.id,
        });

        return { success: true, data: updated };
    }
}