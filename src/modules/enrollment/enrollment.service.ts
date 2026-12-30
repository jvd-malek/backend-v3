import { db } from '../../db/index.js';
import { enrollments, courses, sessions, courseProgress, users, dailyFreeViews } from '../../db/schema/index.js';
import { eq, and, sql, inArray } from 'drizzle-orm';
import { sendNotification, NotificationTemplates } from '../../utils/notification.js';

export class EnrollmentService {

  // ── Helpers for notifications ──
  private async notifyEnrollmentSuccess(userId: string, courseTitle: string, projectId: string, courseId: string) {
    // ── به کاربر ──
    await sendNotification({
      userId,
      projectId,
      ...NotificationTemplates.enrollmentSuccess(courseTitle),
      targetType: 'course',
      targetId: courseId,
    });

    // ── به مدرس دوره ──
    const [course] = await db
      .select({ instructorId: courses.instructorId })
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1);

    if (course) {
      const [user] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      await sendNotification({
        userId: course.instructorId,
        projectId,
        ...NotificationTemplates.newInstructorEnrollment(courseTitle, user?.name || 'کاربر'),
        targetType: 'course',
        targetId: courseId,
      });
    }
  }

  // ── ثبت‌نام در دوره (برای دوره‌های رایگان) ──
  async enroll(userId: string, projectId: string, courseId: string) {
    // Check if already enrolled
    const [existing] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
      .limit(1);

    if (existing) {
      return { success: false, error: 'Already enrolled in this course' };
    }

    // Get course — must belong to the project
    const [course] = await db
      .select()
      .from(courses)
      .where(and(eq(courses.id, courseId), eq(courses.projectId, projectId)))
      .limit(1);

    if (!course) {
      return { success: false, error: 'Course not found' };
    }

    if (!course.isFree && course.price > 0) {
      return { success: false, error: 'This course requires payment. Please complete an order first.' };
    }

    // Calculate paid price
    let paidPrice = course.price;
    if (course.discountPercent && course.discountExpiresAt) {
      if (new Date() < new Date(course.discountExpiresAt)) {
        paidPrice = Math.round(paidPrice * (1 - course.discountPercent / 100));
      }
    }

    if (course.isFree) paidPrice = 0;

    // Create enrollment and increment count in transaction
    const [enrollment] = await db.transaction(async (tx) => {
      const [enr] = await tx
        .insert(enrollments)
        .values({
          userId,
          courseId,
          paidPrice,
          source: 'free',
          status: 'confirmed',
          orderId: null,
        })
        .returning();

      await tx
        .update(courses)
        .set({ enrollmentCount: sql`${courses.enrollmentCount} + 1` })
        .where(eq(courses.id, courseId));

      return [enr];
    });

    // ── نوتیف ──
    await this.notifyEnrollmentSuccess(userId, course.title, projectId, courseId);

    return {
      success: true,
      data: enrollment,
      message: course.isFree || paidPrice === 0 ? 'Enrolled successfully (free)' : 'Enrolled successfully',
    };
  }

  // ── ثبت‌نام از طریق سفارش (برای order.service استفاده میشه) ──
  async createEnrollmentFromOrder(
    userId: string,
    courseId: string,
    paidPrice: number,
    orderId: string,
    source: 'purchase' | 'subscription' = 'purchase'
  ) {
    // Check if already enrolled
    const [existing] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
      .limit(1);

    if (existing) {
      return { success: false, error: 'Already enrolled in this course' };
    }

    const [enrollment] = await db.transaction(async (tx) => {
      const [enr] = await tx
        .insert(enrollments)
        .values({
          userId,
          courseId,
          paidPrice,
          source,
          status: 'confirmed',
          orderId,
        })
        .returning();

      await tx
        .update(courses)
        .set({ enrollmentCount: sql`${courses.enrollmentCount} + 1` })
        .where(eq(courses.id, courseId));

      return [enr];
    });

    // ── گرفتن اطلاعات دوره برای نوتیف ──
    const [course] = await db
      .select({ title: courses.title, projectId: courses.projectId })
      .from(courses)
      .where(eq(courses.id, courseId))
      .limit(1);

    if (course) {
      await this.notifyEnrollmentSuccess(userId, course.title, course.projectId, courseId);
    }

    return { success: true, data: enrollment };
  }

  // ── دریافت ثبت‌نام‌های من ──
  async getMyEnrollments(userId: string, projectId: string) {
    // ── ۱. دوره‌های ثبت‌نام‌شده + دوره‌هایی که کاربر جلسه‌ای دیده ──
    const enrolledCourseIds = await db
      .select({ courseId: enrollments.courseId })
      .from(enrollments)
      .where(eq(enrollments.userId, userId));

    const progressCourseIds = await db
      .select({ courseId: sessions.courseId })
      .from(courseProgress)
      .leftJoin(sessions, eq(courseProgress.sessionId, sessions.id))
      .where(eq(courseProgress.userId, userId));

    const freeViewCourseIds = await db
      .select({ courseId: dailyFreeViews.courseId })
      .from(dailyFreeViews)
      .where(eq(dailyFreeViews.userId, userId));

    // ── ۲. union + حذف تکرار ──
    const allCourseIds = Array.from(new Set([
      ...enrolledCourseIds.map(r => r.courseId),
      ...progressCourseIds.map(r => r.courseId).filter(Boolean) as string[],
      ...freeViewCourseIds.map(r => r.courseId),
    ]));

    if (allCourseIds.length === 0) {
      return { success: true, data: [] };
    }

    // ── ۳. جزییات دوره‌ها ──
    const coursesData = await db
      .select({
        enrollmentId: enrollments.id,
        paidPrice: enrollments.paidPrice,
        enrolledAt: enrollments.enrolledAt,
        course: {
          id: courses.id,
          title: courses.title,
          level: courses.level,
          duration: courses.duration,
          price: courses.price,
          isFree: courses.isFree,
          thumbnail: courses.thumbnail,
          instructorId: courses.instructorId,
        },
        instructor: {
          id: users.id,
          name: users.name,
        },
      })
      .from(courses)
      .leftJoin(enrollments, and(
        eq(enrollments.courseId, courses.id),
        eq(enrollments.userId, userId)
      ))
      .leftJoin(users, eq(courses.instructorId, users.id))
      .where(and(
        inArray(courses.id, allCourseIds),
        eq(courses.projectId, projectId)
      ));

    // ── ۴. پیشرفت هر دوره ──
    const result = await Promise.all(
      coursesData.map(async (item) => {
        const courseId = item.course?.id;
        if (!courseId) return null;

        const totalSessions = await db
          .select({ count: sql<number>`count(*)` })
          .from(sessions)
          .where(and(eq(sessions.courseId, courseId), eq(sessions.isPublished, true)));

        const completedSessions = await db
          .select({ count: sql<number>`count(distinct ${courseProgress.sessionId})` })
          .from(courseProgress)
          .where(
            and(
              eq(courseProgress.userId, userId),
              eq(courseProgress.isCompleted, true),
              sql`${courseProgress.sessionId} IN (SELECT id FROM sessions WHERE course_id = ${courseId})`
            )
          );

        const total = Number(totalSessions[0]?.count || 0);
        const completed = Number(completedSessions[0]?.count || 0);

        return {
          enrollment: {
            id: item.enrollmentId || null,
            paidPrice: item.paidPrice || 0,
            enrolledAt: item.enrolledAt || null,
          },
          course: item.course,
          instructor: item.instructor,
          progress: {
            totalSessions: total,
            completedSessions: completed,
            percent: total > 0 ? Math.round((completed / total) * 100) : 0,
          },
        };
      })
    );

    return { success: true, data: result.filter(Boolean) };
  }

  // ── چک کردن وضعیت ثبت‌نام ──
  async getEnrollmentStatus(userId: string, courseId: string) {
    const [enrollment] = await db
      .select({
        status: enrollments.status,
        paidPrice: enrollments.paidPrice,
        enrolledAt: enrollments.enrolledAt,
      })
      .from(enrollments)
      .where(and(
        eq(enrollments.userId, userId),
        eq(enrollments.courseId, courseId)
      ))
      .limit(1);

    if (!enrollment) {
      return { success: true, data: { isEnrolled: false, status: null } };
    }

    return {
      success: true,
      data: {
        isEnrolled: true,
        status: enrollment.status,
        paidPrice: enrollment.paidPrice,
        enrolledAt: enrollment.enrolledAt,
      },
    };
  }
}