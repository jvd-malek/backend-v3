import { db } from '../../db/index';
import { courseProgress, sessions } from '../../db/schema/index';
import { eq, and, sql } from 'drizzle-orm';

export class ProgressService {
  async upsert(userId: string, sessionId: string, watchedSeconds: number, isCompleted: boolean) {
    const [existing] = await db
      .select()
      .from(courseProgress)
      .where(and(eq(courseProgress.userId, userId), eq(courseProgress.sessionId, sessionId)))
      .limit(1);

    if (existing) {
      const [updated] = await db
        .update(courseProgress)
        .set({
          watchedSeconds: Math.max(existing.watchedSeconds ?? 0, watchedSeconds),
          isCompleted: isCompleted || existing.isCompleted,
          updatedAt: new Date(),
        })
        .where(eq(courseProgress.id, existing.id))
        .returning();

      return { success: true, data: updated };
    }

    const [created] = await db
      .insert(courseProgress)
      .values({ userId, sessionId, watchedSeconds, isCompleted })
      .returning();

    return { success: true, data: created };
  }

  async getByCourse(userId: string, courseId: string) {
    const data = await db
      .select({
        session: {
          id: sessions.id,
          title: sessions.title,
          order: sessions.order,
        },
        progress: {
          id: courseProgress.id,
          watchedSeconds: courseProgress.watchedSeconds,
          isCompleted: courseProgress.isCompleted,
          updatedAt: courseProgress.updatedAt,
        },
      })
      .from(sessions)
      .leftJoin(
        courseProgress,
        and(eq(courseProgress.sessionId, sessions.id), eq(courseProgress.userId, userId))
      )
      .where(eq(sessions.courseId, courseId))
      .orderBy(sessions.order);

    return {
      success: true,
      data: data.map((item) => ({
        sessionId: item.session.id,
        title: item.session.title,
        order: item.session.order,
        watchedSeconds: item.progress?.watchedSeconds || 0,
        isCompleted: item.progress?.isCompleted || false,
        updatedAt: item.progress?.updatedAt || null,
      })),
    };
  }
}
