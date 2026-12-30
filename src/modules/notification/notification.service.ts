import { db } from '../../db/index.js';
import { notifications, notificationReads } from '../../db/schema/index.js';
import { eq, and, or, sql, isNull } from 'drizzle-orm';

export class NotificationService {
  async getUnreadCount(userId: string, projectId: string) {
    const [result] = await db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(
        and(
          or(eq(notifications.userId, userId), isNull(notifications.userId)),
          eq(notifications.projectId, projectId),
          sql`${notifications.id} NOT IN (SELECT notification_id FROM notification_reads WHERE user_id = ${userId})`
        )
      );

    return { success: true, data: { unreadCount: Number(result?.count || 0) } };
  }

  async broadcast(data: { title: string; body: string; type: string; targetType?: string; targetId?: string; projectId: string }) {
    await db.insert(notifications).values({
      userId: null,
      title: data.title,
      body: data.body,
      type: data.type as any,
      targetType: data.targetType,
      targetId: data.targetId || null,
      projectId: data.projectId,
    });
    return { success: true, message: 'Broadcast notification sent' };
  }

  async list(userId: string, projectId: string, page = 1, limit = 20) {
    const offset = (page - 1) * limit;
    const data = await db
      .select({
        id: notifications.id,
        title: notifications.title,
        body: notifications.body,
        type: notifications.type,
        targetType: notifications.targetType,
        targetId: notifications.targetId,
        createdAt: notifications.createdAt,
        isRead: sql<boolean>`CASE WHEN ${notificationReads.id} IS NOT NULL THEN true ELSE false END`,
      })
      .from(notifications)
      .leftJoin(
        notificationReads,
        and(eq(notificationReads.notificationId, notifications.id), eq(notificationReads.userId, userId))
      )
      .where(
        and(
          or(eq(notifications.userId, userId), isNull(notifications.userId)),
          eq(notifications.projectId, projectId)
        )
      )
      .orderBy(sql`${notifications.createdAt} desc`)
      .limit(limit)
      .offset(offset);

    return { success: true, data };
  }

  async markAsRead(userId: string, notificationId: string) {
    const [existing] = await db
      .select()
      .from(notificationReads)
      .where(and(eq(notificationReads.notificationId, notificationId), eq(notificationReads.userId, userId)))
      .limit(1);

    if (!existing) {
      await db.insert(notificationReads).values({ notificationId, userId });
    }

    return { success: true, message: 'Marked as read' };
  }
}
