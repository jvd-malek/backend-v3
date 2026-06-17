import { db } from '../../db/index';
import { courses, users, categories, sessions, enrollments, instructorProfiles } from '../../db/schema/index';
import { eq, and, sql, desc, asc } from 'drizzle-orm';

export interface CourseQuery {
    category?: string;
    level?: string;
    isFree?: string;
    status?: string;
    sort?: string;
    page: number;
    limit: number;
}

interface CreateCourseData {
    title: string;
    description: string;
    instructorId: string;
    level: 'beginner' | 'intermediate' | 'advanced';
    categoryId: string;
    duration: string;
    price: number;
    isFree: boolean;
    accessType: 'free' | 'subscription' | 'purchase';
    status: 'draft' | 'coming_soon' | 'ongoing' | 'completed';
    thumbnail: string;
    discountPercent?: number;
}

export class CourseService {
    async list(query: CourseQuery) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions = [eq(courses.isPublished, true)];
        if (query.category) conditions.push(eq(courses.categoryId, query.category));
        if (query.level) conditions.push(eq(courses.level, query.level as any));
        if (query.isFree === 'true') conditions.push(eq(courses.isFree, true));
        if (query.isFree === 'false') conditions.push(eq(courses.isFree, false));
        if (query.status) conditions.push(eq(courses.status, query.status as any));
        const where = and(...conditions);

        let orderBy: any;
        switch (query.sort) {
            case 'oldest': orderBy = asc(courses.createdAt); break;
            case 'popular': orderBy = desc(courses.enrollmentCount); break;
            case 'rating': orderBy = desc(courses.rating); break;
            case 'price_asc': orderBy = asc(courses.price); break;
            case 'price_desc': orderBy = desc(courses.price); break;
            default: orderBy = desc(courses.createdAt);
        }

        const [data, countResult] = await Promise.all([
            db.select({
                id: courses.id,
                title: courses.title,
                level: courses.level,
                duration: courses.duration,
                price: courses.price,
                isFree: courses.isFree,
                accessType: courses.accessType,
                discountPercent: courses.discountPercent,
                status: courses.status,
                rating: courses.rating,
                ratingCount: courses.ratingCount,
                enrollmentCount: courses.enrollmentCount,
                thumbnail: courses.thumbnail,
                createdAt: courses.createdAt,
                instructor: { id: users.id, name: users.name, avatar: users.avatar },
                category: { id: categories.id, name: categories.name, slug: categories.slug },
            })
            .from(courses)
            .leftJoin(users, eq(courses.instructorId, users.id))
            .leftJoin(categories, eq(courses.categoryId, categories.id))
            .where(where)
            .limit(limit)
            .offset(offset)
            .orderBy(orderBy),
            db.select({ count: sql<number>`count(*)` }).from(courses).where(where),
        ]);

        const total = Number(countResult[0]?.count || 0);
        return { success: true, data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async getById(id: string, userId?: string) {
        const [course] = await db.select({
            id: courses.id,
            title: courses.title,
            description: courses.description,
            level: courses.level,
            duration: courses.duration,
            price: courses.price,
            isFree: courses.isFree,
            accessType: courses.accessType,
            discountPercent: courses.discountPercent,
            discountExpiresAt: courses.discountExpiresAt,
            status: courses.status,
            rating: courses.rating,
            ratingCount: courses.ratingCount,
            enrollmentCount: courses.enrollmentCount,
            thumbnail: courses.thumbnail,
            isPublished: courses.isPublished,
            createdAt: courses.createdAt,
            updatedAt: courses.updatedAt,
            instructor: { id: users.id, name: users.name, phone: users.phone, email: users.email, avatar: users.avatar, bio: users.bio },
            category: { id: categories.id, name: categories.name, slug: categories.slug, parentId: categories.parentId },
        })
        .from(courses)
        .leftJoin(users, eq(courses.instructorId, users.id))
        .leftJoin(categories, eq(courses.categoryId, categories.id))
        .where(eq(courses.id, id))
        .limit(1);

        if (!course || !course.instructor) return { success: false, error: 'Course not found' };

        const [profile] = await db
            .select()
            .from(instructorProfiles)
            .where(eq(instructorProfiles.userId, course.instructor.id))
            .limit(1);

        let isEnrolled = false;
        if (userId) {
            const [enrollment] = await db
                .select()
                .from(enrollments)
                .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, id)))
                .limit(1);
            isEnrolled = !!enrollment;
        }

        const sessionFilter = isEnrolled
            ? and(eq(sessions.courseId, id), eq(sessions.isPublished, true))
            : and(eq(sessions.courseId, id), eq(sessions.isFree, true), eq(sessions.isPublished, true));

        const courseSessions = await db
            .select()
            .from(sessions)
            .where(sessionFilter)
            .orderBy(sessions.order);

        const breadcrumb: Array<{ id: string; name: string; slug: string }> = [];
        if (course.category) {
            let currentCat: any = course.category;
            while (currentCat) {
                breadcrumb.unshift({ id: currentCat.id, name: currentCat.name, slug: currentCat.slug });
                if (currentCat.parentId) {
                    const [parent] = await db.select().from(categories).where(eq(categories.id, currentCat.parentId)).limit(1);
                    if (!parent) break;
                    currentCat = parent;
                } else {
                    break;
                }
            }
        }

        return {
            success: true,
            data: {
                ...course,
                instructor: { ...course.instructor, instructorProfile: profile || undefined },
                category: { ...course.category, breadcrumb },
                sessions: courseSessions,
                isEnrolled,
            },
        };
    }

    async create(data: CreateCourseData) {
        const [created] = await db.insert(courses).values(data).returning();
        return { success: true, data: created };
    }

    async update(id: string, data: Partial<CreateCourseData>) {
        const [existing] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
        if (!existing) return { success: false, error: 'Course not found' };

        const [updated] = await db
            .update(courses)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(courses.id, id))
            .returning();

        return { success: true, data: updated };
    }

    async remove(id: string) {
        const [deleted] = await db.delete(courses).where(eq(courses.id, id)).returning();
        if (!deleted) return { success: false, error: 'Course not found' };
        return { success: true, message: 'Course deleted' };
    }

    async isOwnerOrAdmin(courseId: string, userId: string, userRole: string): Promise<boolean> {
        if (userRole === 'admin') return true;
        const [course] = await db
            .select({ instructorId: courses.instructorId })
            .from(courses)
            .where(eq(courses.id, courseId))
            .limit(1);
        return course?.instructorId === userId;
    }
}