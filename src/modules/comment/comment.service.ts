import { db } from '../../db/index';
import { comments, users } from '../../db/schema/index';
import { eq, and, desc, isNull, inArray } from 'drizzle-orm';
import type { FastifyJWT } from '@fastify/jwt';

export class CommentService {
    async list(targetType: string, targetId: string, page: number, limit: number) {
        const offset = (page - 1) * limit;

        const rootComments = await db
            .select({
                id: comments.id,
                content: comments.content,
                parentId: comments.parentId,
                createdAt: comments.createdAt,
                user: { id: users.id, name: users.name, avatar: users.avatar },
            })
            .from(comments)
            .leftJoin(users, eq(comments.userId, users.id))
            .where(and(
                eq(comments.targetType, targetType as any),
                eq(comments.targetId, targetId),
                eq(comments.isApproved, true),
                isNull(comments.parentId)
            ))
            .orderBy(desc(comments.createdAt))
            .limit(limit)
            .offset(offset);

        const rootIds = rootComments.map(c => c.id);
        const replies = rootIds.length ? await db
            .select({
                id: comments.id,
                content: comments.content,
                parentId: comments.parentId,
                createdAt: comments.createdAt,
                user: { id: users.id, name: users.name, avatar: users.avatar },
            })
            .from(comments)
            .leftJoin(users, eq(comments.userId, users.id))
            .where(and(
                eq(comments.isApproved, true),
                inArray(comments.parentId, rootIds)
            )) : [];

        const data = rootComments.map(c => ({
            ...c,
            replies: replies.filter(r => r.parentId === c.id),
        }));

        return { success: true, data, meta: { page, limit } };
    }

    async create(userId: string, body: { targetType: string; targetId: string; content: string; parentId?: string }) {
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

        return { success: true, data: comment, message: 'Comment submitted and pending approval' };
    }

    async approve(id: string) {
        const [updated] = await db
            .update(comments)
            .set({ isApproved: true, updatedAt: new Date() })
            .where(eq(comments.id, id))
            .returning();

        if (!updated) return { success: false, error: 'Comment not found' };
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