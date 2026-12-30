import { db } from '../../db/index.js';
import {
    sessions,
    courses,
    sessionSections,
    courseProgress,
    dailyFreeViews
} from '../../db/schema/index.js';
import { eq, and, sql, gte } from 'drizzle-orm';
import { CourseService } from '../course/course.service.js';

export class SessionService {

    private courseService = new CourseService();

    // ── دریافت جلسات یک دوره ──
    async getByCourse(courseId: string, userId?: string) {
        const sessionFilter = and(
            eq(sessions.courseId, courseId),
            eq(sessions.isPublished, true)
        );

        const data = await db
            .select({
                id: sessions.id,
                courseId: sessions.courseId,
                chapterId: sessions.chapterId,
                title: sessions.title,
                description: sessions.description,
                contentType: sessions.contentType,
                videoUrl: sessions.videoUrl,
                duration: sessions.duration,
                sessionOrder: sessions.sessionOrder,
                isFree: sessions.isFree,
                isPublished: sessions.isPublished,
                createdAt: sessions.createdAt,
                updatedAt: sessions.updatedAt,
            })
            .from(sessions)
            .where(sessionFilter)
            .orderBy(sessions.sessionOrder);

        // ── اگر کاربر لاگین باشه، پیشرفت هر جلسه رو بگیر ──
        if (userId) {
            const progressData = await db
                .select()
                .from(courseProgress)
                .where(and(
                    eq(courseProgress.userId, userId),
                    sql`${courseProgress.sessionId} IN (SELECT id FROM sessions WHERE course_id = ${courseId} AND is_published = true)`
                ));

            return data.map(session => ({
                ...session,
                progress: progressData.find(p => p.sessionId === session.id) || null,
            }));
        }

        return { success: true, data };
    }

    // ── دریافت یک جلسه با دسترسی ──
    async getByIdWithAccess(
        sessionId: string,
        courseSlug: string,
        projectId: string,
        userId?: string
    ) {
        // ── ۱. دریافت دوره با اسلاگ (با استفاده از سرویس دوره) ──
        const courseResult = await this.courseService.getBySlug(
            courseSlug,
            projectId,
            userId
        );

        if (!courseResult.success || !courseResult.data) {
            return { success: false, error: 'دوره یافت نشد' };
        }

        const course = courseResult.data;

        // ── ۲. پیدا کردن جلسه در لیست جلسات دوره ──
        const allSessions: any[] = [];

        // ── جلسات داخل فصل‌ها ──
        if (course.chapters) {
            for (const chapter of course.chapters) {
                if (chapter.sessions) {
                    allSessions.push(...chapter.sessions);
                }
            }
        }

        const [fullSession] = await db
            .select({
                id: sessions.id,
                courseId: sessions.courseId,
                chapterId: sessions.chapterId,
                title: sessions.title,
                description: sessions.description,
                contentType: sessions.contentType,
                videoUrl: sessions.videoUrl,
                duration: sessions.duration,
                sessionOrder: sessions.sessionOrder,
                isFree: sessions.isFree,
                isPublished: sessions.isPublished,
                createdAt: sessions.createdAt,
                updatedAt: sessions.updatedAt,
            })
            .from(sessions)
            .where(and(
                eq(sessions.id, sessionId),
                eq(sessions.courseId, course.id),
                eq(sessions.isPublished, true)
            ))
            .limit(1);

        if (!fullSession) {
            return { success: false, error: 'جلسه یافت نشد' };
        }

        // ── ۳. پیدا کردن ایندکس جلسه فعلی ──
        const currentIndex = allSessions.findIndex(s => s.id === sessionId);

        // ── ۴. جلسه قبلی و بعدی ──
        const prevSession = currentIndex > 0 ? allSessions[currentIndex - 1] : null;
        const nextSession = currentIndex < allSessions.length - 1 ? allSessions[currentIndex + 1] : null;

        // ── ۵. بررسی دسترسی جلسه بعد ──
        let nextCanAccess = false;
        let currentCanAccess = false;

        if (nextSession) {
            // ── از همون منطق `canAccessContent` استفاده کن ──
            if (course.canAccessContent || nextSession.isFree) {
                nextCanAccess = true;
            } else if (course.access?.type === 'limited') {
                const unlockedCount = course.access.todayViews + course.access.remainingFreeSessions;
                nextCanAccess = nextSession.sessionOrder < unlockedCount;
            }
        }

        if (fullSession) {
            // ── از همون منطق `canAccessContent` استفاده کن ──
            if (course.canAccessContent || fullSession.isFree) {
                currentCanAccess = true;
            } else if (course.access?.type === 'limited') {
                const unlockedCount = course.access.todayViews + course.access.remainingFreeSessions;
                currentCanAccess = fullSession.sessionOrder < unlockedCount;
            }
        }

        if (!currentCanAccess) {
            return { success: false, error: 'شما دسترسی به جلسه را ندارید.' };
        }

        // ── ۶. دریافت سکشن‌های جلسه ──
        const sections = await db
            .select()
            .from(sessionSections)
            .where(eq(sessionSections.sessionId, sessionId))
            .orderBy(sessionSections.sectionOrder);

        // ── ۷. دریافت پیشرفت کاربر ──
        let progress = null;
        if (userId) {
            const [prog] = await db
                .select()
                .from(courseProgress)
                .where(and(
                    eq(courseProgress.userId, userId),
                    eq(courseProgress.sessionId, sessionId)
                ))
                .limit(1);
            progress = prog;
        }

        return {
            success: true,
            data: {
                ...fullSession,
                canAccess: true,
                sections,
                progress,
                poster: course.thumbnail,
                navigation: {
                    prev: prevSession ? { id: prevSession.id, title: prevSession.title } : null,
                    next: nextSession && nextCanAccess ? { id: nextSession.id, title: nextSession.title } : null,
                },
                access: course.access,
                course: {
                    id: course.id,
                    title: course.title,
                    slug: course.slug,
                    accessType: course.accessType,
                },
            },
        };
    }

    // ── دریافت تعداد کل جلسات دیده شده (برای limited_free) ──
    private async getTotalWatchedCount(userId: string, courseId: string): Promise<number> {
        const [record] = await db
            .select({ count: sql<number>`COALESCE(SUM(${dailyFreeViews.watchedCount}), 0)` })
            .from(dailyFreeViews)
            .where(
                and(
                    eq(dailyFreeViews.userId, userId),
                    eq(dailyFreeViews.courseId, courseId)
                )
            )
            .limit(1);
        return record?.count || 0;
    }

    // ── ایجاد جلسه ──
    async create(courseId: string, data: {
        title: string;
        description?: string;
        contentType: 'video' | 'text';
        videoUrl?: string;
        duration?: number;
        sessionOrder: number;
        isFree?: boolean;
        chapterId?: string;
    }) {
        const [created] = await db
            .insert(sessions)
            .values({
                courseId,
                ...data,
                isPublished: true,
            })
            .returning();

        return { success: true, data: created };
    }

    // ── بروزرسانی جلسه ──
    async update(sessionId: string, data: Partial<{
        title: string;
        description?: string;
        contentType: 'video' | 'text';
        videoUrl?: string;
        duration?: number;
        sessionOrder: number;
        isFree?: boolean;
        isPublished?: boolean;
        chapterId?: string | null;
    }>) {
        const [existing] = await db
            .select()
            .from(sessions)
            .where(eq(sessions.id, sessionId))
            .limit(1);

        if (!existing) {
            return { success: false, error: 'جلسه یافت نشد' };
        }

        const [updated] = await db
            .update(sessions)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(sessions.id, sessionId))
            .returning();

        return { success: true, data: updated };
    }

    // ── حذف جلسه ──
    async remove(sessionId: string) {
        const [deleted] = await db
            .delete(sessions)
            .where(eq(sessions.id, sessionId))
            .returning();

        if (!deleted) {
            return { success: false, error: 'جلسه یافت نشد' };
        }

        return { success: true, message: 'جلسه حذف شد' };
    }

    // ── بررسی مالکیت ──
    async isOwnerOrAdmin(sessionId: string, userId: string, userRole: string): Promise<boolean> {
        if (userRole === 'admin') return true;

        const [session] = await db
            .select({ courseId: sessions.courseId })
            .from(sessions)
            .where(eq(sessions.id, sessionId))
            .limit(1);

        if (!session) return false;

        const [course] = await db
            .select({ instructorId: courses.instructorId })
            .from(courses)
            .where(eq(courses.id, session.courseId))
            .limit(1);

        return course?.instructorId === userId;
    }
}