import { db } from '../../db/index';
import { enrollments, courses, sessions, courseProgress, users } from '../../db/schema/index';
import { eq, and, sql } from 'drizzle-orm';

export class EnrollmentService {
  async enroll(userId: string, courseId: string) {
    // Check if already enrolled
    const [existing] = await db
      .select()
      .from(enrollments)
      .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
      .limit(1);

    if (existing) {
      return { success: false, error: 'Already enrolled in this course' };
    }

    // Get course
    const [course] = await db
      .select()
      .from(courses)
      .where(eq(courses.id, courseId))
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
        .values({ userId, courseId, paidPrice })
        .returning();

      await tx
        .update(courses)
        .set({ enrollmentCount: sql`${courses.enrollmentCount} + 1` })
        .where(eq(courses.id, courseId));

      return [enr];
    });

    return {
      success: true,
      data: enrollment,
      message: course.isFree || paidPrice === 0 ? 'Enrolled successfully (free)' : 'Enrolled successfully',
    };
  }

  async getMyEnrollments(userId: string) {
    const data = await db
      .select({
        enrollment: {
          id: enrollments.id,
          paidPrice: enrollments.paidPrice,
          enrolledAt: enrollments.enrolledAt,
        },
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
      .from(enrollments)
      .leftJoin(courses, eq(enrollments.courseId, courses.id))
      .leftJoin(users, eq(courses.instructorId, users.id))
      .where(eq(enrollments.userId, userId))
      .orderBy(enrollments.enrolledAt);

    // Get progress summary for each course
    const result = await Promise.all(
      data.map(async (item) => {
        const courseId = item.course?.id;
        if (!courseId) {
          return { ...item, progress: { totalSessions: 0, completedSessions: 0, percent: 0 } };
        }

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
          ...item,
          progress: {
            totalSessions: total,
            completedSessions: completed,
            percent: total > 0 ? Math.round((completed / total) * 100) : 0,
          },
        };
      })
    );

    return { success: true, data: result };
  }
}
