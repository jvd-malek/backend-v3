import { db } from '../../db/index';
import { sessions, courses, enrollments } from '../../db/schema/index';
import { eq, and } from 'drizzle-orm';

interface CreateSessionData {
    title: string;
    description?: string;
    contentType: 'video' | 'text';
    videoUrl?: string;
    imageUrl?: string;
    textContent?: string;
    duration?: number;
    order: number;
    isFree?: boolean;
}

export class SessionService {
    async getByCourse(courseId: string, userId?: string) {
        let isEnrolled = false;
        if (userId) {
            const [enrollment] = await db
                .select()
                .from(enrollments)
                .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, courseId)))
                .limit(1);
            isEnrolled = !!enrollment;
        }

        const where = isEnrolled
            ? and(eq(sessions.courseId, courseId), eq(sessions.isPublished, true))
            : and(eq(sessions.courseId, courseId), eq(sessions.isFree, true), eq(sessions.isPublished, true));

        const data = await db.select().from(sessions).where(where).orderBy(sessions.order);
        return { success: true, data };
    }

    async create(courseId: string, data: CreateSessionData) {
        const [created] = await db.insert(sessions).values({ ...data, courseId }).returning();
        return { success: true, data: created };
    }

    async update(id: string, data: Partial<CreateSessionData & { isPublished: boolean }>) {
        const [existing] = await db.select().from(sessions).where(eq(sessions.id, id)).limit(1);
        if (!existing) return { success: false, error: 'Session not found' };

        const [updated] = await db
            .update(sessions)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(sessions.id, id))
            .returning();

        return { success: true, data: updated };
    }

    async remove(id: string) {
        const [deleted] = await db.delete(sessions).where(eq(sessions.id, id)).returning();
        if (!deleted) return { success: false, error: 'Session not found' };
        return { success: true, message: 'Session deleted' };
    }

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