import { db } from '../../db/index.js';
import { comments, users } from '../../db/schema/index.js';
import { eq, and, desc, isNull, inArray, sql, type SQL } from 'drizzle-orm';
import type { FastifyJWT } from '@fastify/jwt';
import { sendNotification, NotificationTemplates } from '../../utils/notification.js';

export class CommentService {

    // ── Helpers for notifications ──
    private async notifyCommentCreated(comment: any, projectId: string) {
        // ── به ادمین‌ها (برای تایید) ──
        const admins = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, 'admin'));

        for (const admin of admins) {
            await sendNotification({
                userId: admin.id,
                projectId,
                ...NotificationTemplates.commentCreated(),
                targetType: 'comment',
                targetId: comment.id,
            });
        }
    }

    private async notifyCommentApproved(comment: any, projectId: string) {
        // ── به نویسنده کامنت ──
        await sendNotification({
            userId: comment.userId,
            projectId,
            ...NotificationTemplates.commentApproved(),
            targetType: 'comment',
            targetId: comment.id,
        });
    }

    private async notifyCommentReplied(comment: any, parentComment: any, projectId: string) {
        // ── به نویسنده کامنت اصلی ──
        if (parentComment && parentComment.userId !== comment.userId) {
            await sendNotification({
                userId: parentComment.userId,
                projectId,
                ...NotificationTemplates.commentReplied(),
                targetType: 'comment',
                targetId: comment.id,
            });
        }
    }

    async list(
        targetType: string,
        targetId: string,
        page: number,
        limit: number,
        user?: FastifyJWT['user'] | null
    ) {
        const offset = (page - 1) * limit;
        const isAdmin = user?.role === 'admin';

        // ── شرایط پایه ──
        const baseConditions: SQL[] = [
            eq(comments.targetType, targetType as any),
            eq(comments.targetId, targetId),
        ];

        // ── اگه ادمین نیست، فقط کامنت‌های تایید شده ──
        if (!isAdmin) {
            baseConditions.push(eq(comments.isApproved, true));
        }

        // ── کامنت‌های ریشه (parentId IS NULL) ──
        const [rootComments, countResult] = await Promise.all([
            db
                .select({
                    id: comments.id,
                    userId: comments.userId,
                    targetType: comments.targetType,
                    targetId: comments.targetId,
                    content: comments.content,
                    isApproved: comments.isApproved,
                    parentId: comments.parentId,
                    createdAt: comments.createdAt,
                    updatedAt: comments.updatedAt,
                    user: { id: users.id, name: users.name, avatar: users.avatar },
                })
                .from(comments)
                .leftJoin(users, eq(comments.userId, users.id))
                .where(and(...baseConditions, isNull(comments.parentId)))
                .orderBy(desc(comments.createdAt))
                .limit(limit)
                .offset(offset),
            db
                .select({ count: sql<number>`count(*)` })
                .from(comments)
                .where(and(...baseConditions, isNull(comments.parentId))),
        ]);

        const total = Number(countResult[0]?.count || 0);
        const rootIds = rootComments.map((c) => c.id);

        // ── پاسخ‌ها ──
        const replies = rootIds.length
            ? await db
                .select({
                    id: comments.id,
                    userId: comments.userId,
                    targetType: comments.targetType,
                    targetId: comments.targetId,
                    content: comments.content,
                    isApproved: comments.isApproved,
                    parentId: comments.parentId,
                    createdAt: comments.createdAt,
                    updatedAt: comments.updatedAt,
                    user: { id: users.id, name: users.name, avatar: users.avatar },
                })
                .from(comments)
                .leftJoin(users, eq(comments.userId, users.id))
                .where(and(
                    isAdmin ? undefined : eq(comments.isApproved, true),
                    inArray(comments.parentId, rootIds)
                ))
                .orderBy(comments.createdAt)
            : [];

        const data = rootComments.map((c) => ({
            ...c,
            replies: replies.filter((r) => r.parentId === c.id),
        }));

        return {
            success: true,
            data,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async listForAdmin(query: {
        page: number;
        limit: number;
        targetType?: string;
        isApproved?: boolean;
    }) {
        const { page, limit, targetType, isApproved } = query;
        const offset = (page - 1) * limit;

        const conditions: SQL[] = [];
        if (targetType) conditions.push(eq(comments.targetType, targetType as any));
        if (isApproved !== undefined) conditions.push(eq(comments.isApproved, isApproved));

        const where = conditions.length ? and(...conditions) : undefined;

        const [rows, countResult] = await Promise.all([
            db
                .select({
                    id: comments.id,
                    userId: comments.userId,
                    targetType: comments.targetType,
                    targetId: comments.targetId,
                    content: comments.content,
                    isApproved: comments.isApproved,
                    parentId: comments.parentId,
                    createdAt: comments.createdAt,
                    updatedAt: comments.updatedAt,
                    user: {
                        id: users.id,
                        name: users.name,
                        avatar: users.avatar,
                        phone: users.phone,
                    },
                })
                .from(comments)
                .leftJoin(users, eq(comments.userId, users.id))
                .where(where)
                .orderBy(desc(comments.createdAt))
                .limit(limit)
                .offset(offset),
            db.select({ count: sql<number>`count(*)` }).from(comments).where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);

        return {
            success: true,
            data: rows,
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async create(userId: string, body: { targetType: string; targetId: string; content: string; parentId?: string }, projectId: string) {
        const [comment] = await db
            .insert(comments)
            .values({
                userId,
                targetType: body.targetType as any,
                targetId: body.targetId,
                content: body.content,
                parentId: body.parentId || null,
            })
            .returning();

        // ── اگه پاسخ به کامنت باشه ──
        if (body.parentId) {
            const [parentComment] = await db
                .select()
                .from(comments)
                .where(eq(comments.id, body.parentId))
                .limit(1);

            if (parentComment && parentComment.isApproved) {
                await this.notifyCommentReplied(comment, parentComment, projectId);
            }
        }

        // ── نوتیف به ادمین برای تایید ──
        await this.notifyCommentCreated(comment, projectId);

        return { success: true, data: comment, message: 'Comment submitted and pending approval' };
    }

    async approve(id: string, projectId: string) {
        const [updated] = await db
            .update(comments)
            .set({ isApproved: true, updatedAt: new Date() })
            .where(eq(comments.id, id))
            .returning();

        if (!updated) return { success: false, error: 'Comment not found' };

        await this.notifyCommentApproved(updated, projectId);

        return { success: true, data: updated };
    }

    async remove(id: string, user: FastifyJWT['user']) {
        const [comment] = await db.select().from(comments).where(eq(comments.id, id)).limit(1);
        if (!comment) return { success: false, error: 'Comment not found', status: 404 };
        if (comment.userId !== user.id && user.role !== 'admin') {
            return { success: false, error: 'Forbidden', status: 403 };
        }

        await db.delete(comments).where(eq(comments.id, id));
        return { success: true, message: 'Comment deleted' };
    }
}