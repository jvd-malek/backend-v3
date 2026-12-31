import { businessDate } from '../../shared/business-time.js';
import { db } from '../../db/index.js';
import {
    courseProgress,
    sessions,
    courses,
    chapters,
    dailyFreeViews,
    enrollments,
    userSubscriptions,
} from '../../db/schema/index.js';
import { eq, and, sql, gte,inArray } from 'drizzle-orm';

export class ProgressService {

  // ── ثبت تکمیل جلسه (ساده) ──
  async markComplete(userId: string, sessionId: string) {
    // ── ۱. دریافت جلسه ──
    const [session] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, sessionId))
      .limit(1);

    if (!session) {
      return { success: false, error: 'جلسه یافت نشد' };
    }

    // ── ۲. دریافت دوره ──
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.id, session.courseId))
      .limit(1);

    if (!course) {
      return { success: false, error: 'دوره یافت نشد' };
    }

    // ── ۳. بررسی آیا قبلاً تکمیل شده ──
    const [existingProgress] = await db
      .select()
      .from(courseProgress)
      .where(and(
        eq(courseProgress.userId, userId),
        eq(courseProgress.sessionId, sessionId)
      ))
      .limit(1);

    // ── ۴. ثبت تکمیل ──
    let progressData;
    if (existingProgress) {
      // ── اگه قبلاً تکمیل شده، فقط بروزرسانی ──
      if (existingProgress.isCompleted) {
        return {
          success: true,
          data: existingProgress,
          message: 'قبلاً تکمیل شده',
          consumed: false, // ← سهمیه مصرف نمیشه
        };
      }

      const [updated] = await db
        .update(courseProgress)
        .set({
          isCompleted: true,
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(courseProgress.id, existingProgress.id))
        .returning();
      progressData = updated;
    } else {
      const [created] = await db
        .insert(courseProgress)
        .values({
          userId,
          sessionId,
          isCompleted: true,
          completedAt: new Date(),
        })
        .returning();
      progressData = created;
    }

    // ── ۵. 🆕 بررسی و مصرف سهمیه ──
    let consumed = false;

    // ── اگه دسترسی کامل داره یا جلسه رایگانه، نیازی به مصرف نیست ──
    const hasFullAccess = await this.checkFullAccess(userId, course.id);

    if (!hasFullAccess && !session.isFree && course.accessType === 'limited_free') {
      // ── بررسی اینکه آیا این جلسه داخل سهمیه امروز هست ──
      const totalWatched = await this.getTotalWatchedCount(userId, course.id);
      const dailyFreeLimit = course.dailyFreeLimit || 2;

      // ── اگه جلسه داخل محدوده سهمیه هست ──
      if (session.sessionOrder >= totalWatched && session.sessionOrder < totalWatched + dailyFreeLimit) {
        // ── مصرف سهمیه ──
        await this.incrementDailyFreeView(userId, course.id);
        consumed = true;
      }
    }

    return {
      success: true,
      data: progressData,
      message: 'جلسه تکمیل شد',
      consumed, // ← آیا سهمیه مصرف شد؟
    };
  }

  // ── بررسی دسترسی کامل ──
  private async checkFullAccess(userId: string, courseId: string): Promise<boolean> {
    // ── اشتراک ──
    const [subscription] = await db
      .select()
      .from(userSubscriptions)
      .where(and(
        eq(userSubscriptions.userId, userId),
        eq(userSubscriptions.isActive, true),
        gte(userSubscriptions.endDate, new Date())
      ))
      .limit(1);

    if (subscription) return true;

    // ── خرید ──
    const [purchase] = await db
      .select()
      .from(enrollments)
      .where(and(
        eq(enrollments.userId, userId),
        eq(enrollments.courseId, courseId),
        eq(enrollments.status, 'confirmed')
      ))
      .limit(1);

    return !!purchase;
  }

  // ── تعداد کل جلسات دیده شده ──
  private async getTotalWatchedCount(userId: string, courseId: string): Promise<number> {
    const [record] = await db
      .select({ count: sql<number>`COALESCE(SUM(${dailyFreeViews.watchedCount}), 0)` })
      .from(dailyFreeViews)
      .where(and(
        eq(dailyFreeViews.userId, userId),
        eq(dailyFreeViews.courseId, courseId)
      ))
      .limit(1);
    return record?.count || 0;
  }

  // ── مصرف سهمیه ──
  private async incrementDailyFreeView(userId: string, courseId: string): Promise<void> {
    const today = businessDate();

    await db
      .insert(dailyFreeViews)
      .values({
        userId,
        courseId,
        date: today,
        watchedCount: 1,
      })
      .onConflictDoUpdate({
        target: [dailyFreeViews.userId, dailyFreeViews.courseId, dailyFreeViews.date],
        set: {
          watchedCount: sql`${dailyFreeViews.watchedCount} + 1`,
          updatedAt: new Date(),
        },
      });
  }


  // ── دریافت پیشرفت کل دوره ──
  async getCourseProgress(userId: string, courseId: string) {
    // ── دریافت همه جلسات دوره ──
    const allSessions = await db
      .select({ id: sessions.id })
      .from(sessions)
      .where(and(
        eq(sessions.courseId, courseId),
        eq(sessions.isPublished, true)
      ));

    if (allSessions.length === 0) {
      return {
        success: true,
        data: {
          totalSessions: 0,
          completedSessions: 0,
          percent: 0,
          sessionsProgress: [],
        },
      };
    }

    const sessionIds = allSessions.map(s => s.id);

    // ── دریافت پیشرفت کاربر ──
    const progress = await db
      .select()
      .from(courseProgress)
      .where(and(
        eq(courseProgress.userId, userId),
        inArray(courseProgress.sessionId, sessionIds)
      ));

    const totalSessions = allSessions.length;
    const completedSessions = progress.filter(p => p.isCompleted).length;
    const percent = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

    const sessionsProgress = allSessions.map(session => {
      const prog = progress.find(p => p.sessionId === session.id);
      return {
        sessionId: session.id,
        isCompleted: prog?.isCompleted || false,
        completedAt: prog?.completedAt || null,
      };
    });

    return {
      success: true,
      data: {
        totalSessions,
        completedSessions,
        percent,
        sessionsProgress,
      },
    };
  }

  // ── دریافت پیشرفت هر فصل ──
  async getChapterProgress(userId: string, courseId: string) {
    const chaptersData = await db
      .select({
        id: chapters.id,
        title: chapters.title,
        chapterOrder: chapters.chapterOrder,
      })
      .from(chapters)
      .where(and(
        eq(chapters.courseId, courseId),
        eq(chapters.isPublished, true)
      ))
      .orderBy(chapters.chapterOrder);

    const result = await Promise.all(
      chaptersData.map(async (chapter) => {
        const sessionsData = await db
          .select({ id: sessions.id })
          .from(sessions)
          .where(and(
            eq(sessions.chapterId, chapter.id),
            eq(sessions.isPublished, true)
          ));

        const sessionIds = sessionsData.map(s => s.id);

        if (sessionIds.length === 0) {
          return { ...chapter, totalSessions: 0, completedSessions: 0, percent: 0 };
        }

        const progress = await db
          .select()
          .from(courseProgress)
          .where(and(
            eq(courseProgress.userId, userId),
            inArray(courseProgress.sessionId, sessionIds)
          ));

        const completed = progress.filter(p => p.isCompleted).length;
        const total = sessionIds.length;

        return {
          ...chapter,
          totalSessions: total,
          completedSessions: completed,
          percent: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      })
    );

    return { success: true, data: result };
  }

  // ── دریافت وضعیت یک جلسه ──
  async getSessionProgress(userId: string, sessionId: string) {
    const [progress] = await db
      .select()
      .from(courseProgress)
      .where(and(
        eq(courseProgress.userId, userId),
        eq(courseProgress.sessionId, sessionId)
      ))
      .limit(1);

    return {
      success: true,
      data: progress || {
        userId,
        sessionId,
        isCompleted: false,
        completedAt: null,
      },
    };
  }
}