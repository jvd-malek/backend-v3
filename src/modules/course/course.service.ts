import { db } from '../../db/index.js';
import {
    courses,
    users,
    categories,
    sessions,
    chapters,
    enrollments,
    instructorProfiles,
    dailyFreeViews,
    userSubscriptions,
    courseProgress,
} from '../../db/schema/index.js';
import { eq, and, sql, desc, asc, gte, lte, type SQL, inArray } from 'drizzle-orm';
import { buildSearchWithRank } from '../../utils/search.js';
import { buildDiscountCondition, buildPriceRangeCondition } from '../../utils/conditions.js';
import { broadcastNotification, NotificationTemplates, sendNotification } from '../../utils/notification.js';

export interface CourseQuery {
    category?: string;
    level?: string;
    isFree?: string;
    status?: string;
    sort?: string;
    page: number;
    limit: number;
    projectId: string;
    search?: string;
    minPrice?: number;
    maxPrice?: number;
    hasDiscount?: boolean;
    minRating?: number;
}

interface CreateCourseData {
    title: string;
    slug: string;
    description: string;
    instructorId: string;
    level: 'beginner' | 'intermediate' | 'advanced';
    categoryId: string;
    duration: string;
    price: number;
    isFree: boolean;
    accessType: 'free' | 'limited_free' | 'purchase';
    status: 'draft' | 'coming_soon' | 'ongoing' | 'completed';
    thumbnail: string;
    discountPercent?: number;
    dailyFreeLimit?: number;
    projectId: string;
    isPublished: boolean,
}

export class CourseService {

    // ── محاسبه تعداد کل جلسات دیده شده (همه روزها) ──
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
        return Number(record?.count || 0);
    }

    // ── محاسبه تعداد جلسات دیده شده امروز ──
    private async getTodayWatchedCount(userId: string, courseId: string): Promise<number> {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const [record] = await db
            .select({ count: dailyFreeViews.watchedCount })
            .from(dailyFreeViews)
            .where(and(
                eq(dailyFreeViews.userId, userId),
                eq(dailyFreeViews.courseId, courseId),
                gte(dailyFreeViews.date, today),
                lte(dailyFreeViews.date, tomorrow)
            ))
            .limit(1);
        return Number(record?.count || 0);
    }

    // ── افزایش تعداد جلسات دیده شده ──
    private async incrementDailyFreeView(userId: string, courseId: string): Promise<void> {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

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

    // ── 🆕 بررسی دسترسی کاربر به دوره (بهینه‌شده) ──
    private async getUserCourseAccess(
        userId: string | undefined,
        courseId: string,
        course: any
    ): Promise<{
        accessType: 'full' | 'limited' | 'none';
        todayViews: number;
        remainingFreeSessions: number;
        canAccessAll: boolean;
        todayWatched: number;
    }> {
        // ── ۱. دوره رایگان → دسترسی کامل (بدون کوئری) ──
        if (course.accessType === 'free') {
            return {
                accessType: 'full',
                todayViews: 0,
                todayWatched: 0,
                remainingFreeSessions: 0,
                canAccessAll: true,
            };
        }

        // ── ۲. کاربر لاگین نکرده → بدون دسترسی (بدون کوئری) ──
        if (!userId) {
            return {
                accessType: 'none',
                todayViews: 0,
                todayWatched: 0,
                remainingFreeSessions: 0,
                canAccessAll: false,
            };
        }

        // ── ۳. بررسی اشتراک + خرید به صورت موازی ──
        const [subscriptionResult, purchaseResult] = await Promise.all([
            db
                .select()
                .from(userSubscriptions)
                .where(
                    and(
                        eq(userSubscriptions.userId, userId),
                        eq(userSubscriptions.isActive, true),
                        gte(userSubscriptions.endDate, new Date())
                    )
                )
                .limit(1),
            db
                .select()
                .from(enrollments)
                .where(
                    and(
                        eq(enrollments.userId, userId),
                        eq(enrollments.courseId, courseId),
                        eq(enrollments.status, 'confirmed')
                    )
                )
                .limit(1),
        ]);

        // ── اگه اشتراک یا خرید داشته باشه → دسترسی کامل ──
        if (subscriptionResult[0] || purchaseResult[0]) {
            return {
                accessType: 'full',
                todayViews: 0,
                todayWatched: 0,
                remainingFreeSessions: 0,
                canAccessAll: true,
            };
        }

        // ── ۴. رایگان محدود (limited_free) ──
        if (course.accessType === 'limited_free') {
            // ── بررسی total + today به صورت موازی ──
            const [totalWatched, todayWatched] = await Promise.all([
                this.getTotalWatchedCount(userId, courseId),
                this.getTodayWatchedCount(userId, courseId),
            ]);

            const dailyFreeLimit = course.dailyFreeLimit || 2;
            const remainingFreeSessions = Math.max(0, dailyFreeLimit - todayWatched);

            return {
                accessType: 'limited',
                todayViews: totalWatched,
                todayWatched,
                remainingFreeSessions,
                canAccessAll: false,
            };
        }

        // ── ۵. پولی (purchase) → بدون دسترسی ──
        if (course.accessType === 'purchase') {
            return {
                accessType: 'none',
                todayViews: 0,
                todayWatched: 0,
                remainingFreeSessions: 0,
                canAccessAll: false,
            };
        }

        return {
            accessType: 'none',
            todayViews: 0,
            todayWatched: 0,
            remainingFreeSessions: 0,
            canAccessAll: false,
        };
    }

    // ── دریافت زیردسته‌ها ──
    private async getAllSubCategoryIds(categoryId: string): Promise<string[]> {
        const ids: string[] = [];
        const collectIds = async (parentId: string) => {
            const children = await db
                .select({ id: categories.id })
                .from(categories)
                .where(eq(categories.parentId, parentId));
            for (const child of children) {
                ids.push(child.id);
                await collectIds(child.id);
            }
        };
        await collectIds(categoryId);
        return ids;
    }

    // ── ارسال نوتیف ──
    private async notifyCoursePublished(course: any, projectId: string) {
        await broadcastNotification({
            projectId,
            ...NotificationTemplates.coursePublished(course.title),
            targetType: 'course',
            targetId: course.id,
        });
    }

    private async notifyCourseUpdated(course: any, projectId: string) {
        const enrolledUsers = await db
            .select({ userId: enrollments.userId })
            .from(enrollments)
            .where(eq(enrollments.courseId, course.id));

        for (const enrolled of enrolledUsers) {
            await sendNotification({
                userId: enrolled.userId,
                projectId,
                ...NotificationTemplates.courseUpdated(course.title),
                targetType: 'course',
                targetId: course.id,
            });
        }
    }

    // ── تماشای جلسه رایگان محدود ──
    async watchFreeSession(userId: string, courseId: string, sessionId: string) {
        const [session] = await db
            .select()
            .from(sessions)
            .where(and(
                eq(sessions.id, sessionId),
                eq(sessions.courseId, courseId)
            ))
            .limit(1);

        if (!session) {
            return { success: false, error: 'جلسه یافت نشد' };
        }

        const [course] = await db
            .select()
            .from(courses)
            .where(eq(courses.id, courseId))
            .limit(1);

        if (!course) {
            return { success: false, error: 'دوره یافت نشد' };
        }

        const access = await this.getUserCourseAccess(userId, courseId, course);

        if (access.canAccessAll) {
            return {
                success: true,
                message: 'دسترسی کامل، نیازی به ردیابی نیست',
                data: { remainingFreeSessions: -1, todayViews: -1 }
            };
        }

        if (access.accessType !== 'limited') {
            return { success: false, error: 'این دوره دسترسی رایگان محدود ندارد' };
        }

        const totalWatched = access.todayViews;
        const dailyFreeLimit = course.dailyFreeLimit || 2;

        if (session.sessionOrder < totalWatched) {
            return {
                success: false,
                error: 'این جلسه قبلاً دیده شده است',
                data: { remainingFreeSessions: access.remainingFreeSessions, todayViews: totalWatched }
            };
        }

        if (session.sessionOrder >= totalWatched + dailyFreeLimit) {
            return {
                success: false,
                error: 'لطفاً ابتدا جلسات قبلی را ببینید',
                data: {
                    remainingFreeSessions: access.remainingFreeSessions,
                    todayViews: totalWatched,
                    nextAvailable: totalWatched
                }
            };
        }

        await this.incrementDailyFreeView(userId, courseId);

        const newTotalWatched = await this.getTotalWatchedCount(userId, courseId);
        const newTodayWatched = await this.getTodayWatchedCount(userId, courseId);

        return {
            success: true,
            message: 'جلسه با موفقیت تماشا شد',
            data: {
                remainingFreeSessions: Math.max(0, dailyFreeLimit - newTodayWatched),
                todayViews: newTotalWatched,
                todayWatched: newTodayWatched,
                totalWatched: newTotalWatched,
            },
        };
    }

    // ── دریافت پیشرفت کل دوره ──
    private async getCourseProgress(userId: string, courseId: string) {
        const progressResult = await db
            .select({
                totalSessions: sql<number>`COUNT(DISTINCT ${sessions.id})`,
                completedSessions: sql<number>`COUNT(DISTINCT ${courseProgress.sessionId})`,
            })
            .from(sessions)
            .leftJoin(
                courseProgress,
                and(
                    eq(courseProgress.sessionId, sessions.id),
                    eq(courseProgress.userId, userId),
                    eq(courseProgress.isCompleted, true)
                )
            )
            .where(and(
                eq(sessions.courseId, courseId),
                eq(sessions.isPublished, true)
            ));

        if (progressResult && progressResult.length > 0) {
            const total = Number(progressResult[0]?.totalSessions || 0);
            const completed = Number(progressResult[0]?.completedSessions || 0);
            return {
                totalSessions: total,
                completedSessions: completed,
                percent: total > 0 ? Math.round((completed / total) * 100) : 0,
            };
        }
        return null;
    }

    // ── 🆕 دریافت فصل‌ها با جلسات و پیشرفت (بهینه‌شده) ──
    private async getChaptersWithProgress(userId: string | undefined, courseId: string) {
        // ── ۱. دریافت فصل‌ها ──
        const chaptersData = await db
            .select({
                id: chapters.id,
                title: chapters.title,
                description: chapters.description,
                chapterOrder: chapters.chapterOrder,
                isPublished: chapters.isPublished,
                createdAt: chapters.createdAt,
                updatedAt: chapters.updatedAt,
            })
            .from(chapters)
            .where(and(
                eq(chapters.courseId, courseId),
                eq(chapters.isPublished, true)
            ))
            .orderBy(chapters.chapterOrder);

        // ── ۲. دریافت همه جلسات دوره ──
        const sessionsData = await db
            .select({
                id: sessions.id,
                courseId: sessions.courseId,
                chapterId: sessions.chapterId,
                title: sessions.title,
                contentType: sessions.contentType,
                duration: sessions.duration,
                sessionOrder: sessions.sessionOrder,
                isFree: sessions.isFree,
                isPublished: sessions.isPublished,
                createdAt: sessions.createdAt,
                updatedAt: sessions.updatedAt,
            })
            .from(sessions)
            .where(and(
                eq(sessions.courseId, courseId),
                eq(sessions.isPublished, true)
            ))
            .orderBy(sessions.sessionOrder);

        // ── ۳. 🆕 دریافت همه پیشرفت‌ها با یک کوئری ──
        let userProgress: Record<string, { isCompleted: boolean; completedAt: Date | null }> = {};

        if (userId && sessionsData.length > 0) {
            const sessionIds = sessionsData.map(s => s.id);

            const progressData = await db
                .select({
                    sessionId: courseProgress.sessionId,
                    isCompleted: courseProgress.isCompleted,
                    completedAt: courseProgress.completedAt,
                })
                .from(courseProgress)
                .where(and(
                    eq(courseProgress.userId, userId),
                    inArray(courseProgress.sessionId, sessionIds)
                ));

            userProgress = progressData.reduce((acc, p) => {
                acc[p.sessionId] = {
                    isCompleted: Boolean(p.isCompleted),
                    completedAt: p.completedAt,
                };
                return acc;
            }, {} as Record<string, { isCompleted: boolean; completedAt: Date | null }>);
        }

        // ── ۴. اضافه کردن progress به هر جلسه ──
        const sessionsWithProgress = sessionsData.map(session => ({
            ...session,
            progress: userProgress[session.id] || null,
        }));

        // ── ۵. گروه‌بندی جلسات بر اساس فصل ──
        const chaptersWithSessions = chaptersData.map(chapter => {
            const chapterSessions = sessionsWithProgress.filter(s => s.chapterId === chapter.id);
            const completedCount = chapterSessions.filter(s => s.progress?.isCompleted).length;
            const totalCount = chapterSessions.length;

            return {
                ...chapter,
                sessions: chapterSessions,
                progress: {
                    totalSessions: totalCount,
                    completedSessions: completedCount,
                    percent: totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0,
                },
            };
        });

        // ── ۶. جلسات بدون فصل ──
        const orphanSessions = sessionsWithProgress.filter(s => !s.chapterId);

        // ── ۷. جلسه معرفی (اولین جلسه) ──
        const introSession = sessionsWithProgress.find(s => s.sessionOrder === 0);

        return {
            chapters: chaptersWithSessions,
            orphanSessions,
            introSession: introSession || null,
        };
    }

    // ── لیست دوره‌ها ──
    async list(query: CourseQuery) {
        const page = query.page || 1;
        const limit = query.limit || 10;
        const offset = (page - 1) * limit;

        const conditions: SQL[] = [
            eq(courses.isPublished, true),
            eq(courses.projectId, query.projectId)
        ];

        if (query.category) {
            const subCategoryIds = await this.getAllSubCategoryIds(query.category);
            const allIds = [query.category, ...subCategoryIds];
            conditions.push(inArray(courses.categoryId, allIds));
        }
        if (query.level) conditions.push(eq(courses.level, query.level as any));
        if (query.isFree === 'true') conditions.push(eq(courses.isFree, true));
        if (query.isFree === 'false') conditions.push(eq(courses.isFree, false));
        if (query.status) conditions.push(eq(courses.status, query.status as any));

        const priceConditions = buildPriceRangeCondition(courses, query.minPrice, query.maxPrice);
        conditions.push(...priceConditions);

        if (query.hasDiscount) {
            conditions.push(buildDiscountCondition(courses));
        }
        if (query.minRating !== undefined) {
            conditions.push(gte(courses.rating, query.minRating));
        }

        let rank: SQL | undefined;
        if (query.search && query.search.trim().length > 0) {
            const searchResult = buildSearchWithRank(query.search, {
                title: courses.title,
                description: courses.description,
            });
            if (searchResult.where) {
                conditions.push(searchResult.where);
            }
            rank = searchResult.rank;
        }

        const where = conditions.length > 0 ? and(...conditions) : undefined;

        let orderBy: any;
        if (rank) {
            orderBy = desc(rank);
        } else {
            switch (query.sort) {
                case 'newest': orderBy = desc(courses.createdAt); break;
                case 'oldest': orderBy = asc(courses.createdAt); break;
                case 'popular': orderBy = desc(courses.enrollmentCount); break;
                case 'rating': orderBy = desc(courses.rating); break;
                case 'price_asc': orderBy = asc(courses.price); break;
                case 'price_desc': orderBy = desc(courses.price); break;
                default: orderBy = desc(courses.createdAt);
            }
        }

        const selectFields = {
            id: courses.id,
            title: courses.title,
            description: courses.description,
            slug: courses.slug,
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
            updatedAt: courses.updatedAt,
            instructor: {
                id: users.id,
                name: users.name,
                avatar: users.avatar
            },
            category: {
                id: categories.id,
                name: categories.name,
                slug: categories.slug
            },
            sessionsCount: sql<number>`(
                SELECT COUNT(*) FROM ${sessions} 
                WHERE ${sessions.courseId} = ${courses.id} 
                AND ${sessions.isPublished} = true
            )`,
        };

        const selectWithRank = rank ? { ...selectFields, rank } : selectFields;

        const [data, countResult] = await Promise.all([
            db.select(selectWithRank)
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

    // ── دریافت دوره با ID ──
    async getById(id: string, projectId: string, userId?: string) {
        const [course] = await db.select({
            id: courses.id,
            title: courses.title,
            slug: courses.slug,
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
            dailyFreeLimit: courses.dailyFreeLimit,
            instructor: {
                id: users.id,
                name: users.name,
                phone: users.phone,
                email: users.email,
                avatar: users.avatar,
                bio: users.bio,
            },
            category: {
                id: categories.id,
                name: categories.name,
                slug: categories.slug,
                parentId: categories.parentId,
            },
        })
            .from(courses)
            .leftJoin(users, eq(courses.instructorId, users.id))
            .leftJoin(categories, eq(courses.categoryId, categories.id))
            .where(and(eq(courses.id, id), eq(courses.projectId, projectId)))
            .limit(1);

        if (!course || !course.instructor) return { success: false, error: 'Course not found' };

        const access = await this.getUserCourseAccess(userId, id, course);

        const [profile] = await db
            .select()
            .from(instructorProfiles)
            .where(eq(instructorProfiles.userId, course.instructor.id))
            .limit(1);

        // ── دریافت فصل‌ها، جلسات، پیشرفت و جلسه معرفی ──
        const { chapters: chaptersWithSessions, orphanSessions, introSession } =
            await this.getChaptersWithProgress(userId, id);

        // ── پیشرفت کلی دوره ──
        let courseProgressData = null;
        if (userId) {
            courseProgressData = await this.getCourseProgress(userId, id);
        }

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
                instructor: {
                    ...course.instructor,
                    instructorProfile: profile || undefined,
                },
                introSessionId: introSession?.id || null,
                category: { ...course.category, breadcrumb },
                chapters: chaptersWithSessions,
                orphanSessions,
                progress: courseProgressData,
                access: {
                    type: access.accessType,
                    todayViews: access.todayViews,
                    todayWatched: access.todayWatched,
                    remainingFreeSessions: access.remainingFreeSessions,
                    canAccessAll: access.canAccessAll,
                    dailyFreeLimit: course.dailyFreeLimit || 2,
                },
            },
        };
    }

    // ── دریافت دوره با Slug ──
    async getBySlug(slug: string, projectId: string, userId?: string) {
        const [course] = await db.select({
            id: courses.id,
            title: courses.title,
            slug: courses.slug,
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
            dailyFreeLimit: courses.dailyFreeLimit,
            instructor: {
                id: users.id,
                name: users.name,
                phone: users.phone,
                email: users.email,
                avatar: users.avatar,
                bio: users.bio,
            },
            category: {
                id: categories.id,
                name: categories.name,
                slug: categories.slug,
                parentId: categories.parentId,
            },
        })
            .from(courses)
            .leftJoin(users, eq(courses.instructorId, users.id))
            .leftJoin(categories, eq(courses.categoryId, categories.id))
            .where(and(eq(courses.slug, slug), eq(courses.projectId, projectId)))
            .limit(1);

        if (!course || !course.instructor) return { success: false, error: 'Course not found' };

        const access = await this.getUserCourseAccess(userId, course.id, course);

        const [profile] = await db
            .select()
            .from(instructorProfiles)
            .where(eq(instructorProfiles.userId, course.instructor.id))
            .limit(1);

        // ── دریافت فصل‌ها، جلسات، پیشرفت و جلسه معرفی ──
        const { chapters: chaptersWithSessions, orphanSessions, introSession } =
            await this.getChaptersWithProgress(userId, course.id);

        // ── پیشرفت کلی دوره ──
        let courseProgressData = null;
        if (userId) {
            courseProgressData = await this.getCourseProgress(userId, course.id);
        }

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
                instructor: {
                    ...course.instructor,
                    instructorProfile: profile || undefined,
                },
                introSessionId: introSession?.id || null,
                category: { ...course.category, breadcrumb },
                chapters: chaptersWithSessions,
                orphanSessions,
                canAccessContent: access.canAccessAll,
                progress: courseProgressData,
                access: {
                    type: access.accessType,
                    todayViews: access.todayViews,
                    todayWatched: access.todayWatched,
                    remainingFreeSessions: access.remainingFreeSessions,
                    canAccessAll: access.canAccessAll,
                    dailyFreeLimit: course.dailyFreeLimit || 2,
                },
            },
        };
    }

    // ── ایجاد دوره ──
    async create(data: CreateCourseData) {
        const [created] = await db
            .insert(courses)
            .values({
                title: data.title,
                slug: data.slug,
                description: data.description,
                instructorId: data.instructorId,
                level: data.level,
                categoryId: data.categoryId,
                duration: data.duration,
                price: data.price,
                isFree: data.isFree,
                accessType: data.accessType,
                status: data.status,
                thumbnail: data.thumbnail,
                discountPercent: data.discountPercent,
                dailyFreeLimit: data.dailyFreeLimit || 2,
                projectId: data.projectId,
                isPublished: data.isPublished
            })
            .returning();

        if (created.isPublished) {
            await this.notifyCoursePublished(created, data.projectId);
        }

        return { success: true, data: created };
    }

    // ── بروزرسانی دوره ──
    async update(id: string, projectId: string, data: Partial<CreateCourseData & { isPublished: boolean }>) {
        const [existing] = await db.select().from(courses).where(and(eq(courses.id, id), eq(courses.projectId, projectId))).limit(1);
        if (!existing) return { success: false, error: 'Course not found' };

        const [updated] = await db
            .update(courses)
            .set({ ...data, updatedAt: new Date() })
            .where(eq(courses.id, id))
            .returning();

        if (data.isPublished && !existing.isPublished) {
            await this.notifyCoursePublished(updated, projectId);
        }

        if (existing.isPublished && Object.keys(data).length > 0) {
            await this.notifyCourseUpdated(updated, projectId);
        }

        return { success: true, data: updated };
    }

    // ── حذف دوره ──
    async remove(id: string, projectId: string) {
        const [deleted] = await db.delete(courses).where(and(eq(courses.id, id), eq(courses.projectId, projectId))).returning();
        if (!deleted) return { success: false, error: 'Course not found' };
        return { success: true, message: 'Course deleted' };
    }

    // ── بررسی مالکیت ──
    async isOwnerOrAdmin(courseId: string, userId: string, userRole: string): Promise<boolean> {
        if (userRole === 'admin') return true;
        const [course] = await db
            .select({ instructorId: courses.instructorId })
            .from(courses)
            .where(eq(courses.id, courseId))
            .limit(1);
        return course?.instructorId === userId;
    }

    // ═══════════════════════════════════════════
    // CHAPTERS
    // ═══════════════════════════════════════════

    // ── لیست فصل‌های یک دوره ──
    async getChapters(courseId: string) {
        const chaptersData = await db
            .select()
            .from(chapters)
            .where(eq(chapters.courseId, courseId))
            .orderBy(asc(chapters.chapterOrder));

        // ── تعداد جلسات هر فصل ──
        const chaptersWithCount = await Promise.all(
            chaptersData.map(async (chapter) => {
                const [countResult] = await db
                    .select({ count: sql<number>`count(*)` })
                    .from(sessions)
                    .where(eq(sessions.chapterId, chapter.id));

                return {
                    ...chapter,
                    sessionsCount: Number(countResult?.count || 0),
                };
            })
        );

        return { success: true, data: chaptersWithCount };
    }

    // ── دریافت یک فصل ──
    async getChapterById(id: string) {
        const [chapter] = await db
            .select()
            .from(chapters)
            .where(eq(chapters.id, id))
            .limit(1);

        if (!chapter) {
            return { success: false, error: 'فصل یافت نشد' };
        }

        return { success: true, data: chapter };
    }

    // ── ایجاد فصل ──
    async createChapter(data: {
        courseId: string;
        title: string;
        description?: string;
        chapterOrder: number;
        isPublished?: boolean;
    }) {
        // ── چک تکراری در order ──
        const [existing] = await db
            .select()
            .from(chapters)
            .where(and(
                eq(chapters.courseId, data.courseId),
                eq(chapters.chapterOrder, data.chapterOrder)
            ))
            .limit(1);

        // ── shift: همه فصل‌های بعدی +1 ──
        if (existing) {
            await db
                .update(chapters)
                .set({ chapterOrder: sql`${chapters.chapterOrder} + 1` })
                .where(and(
                    eq(chapters.courseId, data.courseId),
                    sql`${chapters.chapterOrder} >= ${data.chapterOrder}`
                ));
        }

        const [created] = await db
            .insert(chapters)
            .values({
                courseId: data.courseId,
                title: data.title,
                description: data.description || null,
                chapterOrder: data.chapterOrder,
                isPublished: data.isPublished ?? true,
            })
            .returning();

        return { success: true, data: created };
    }

    // ── بروزرسانی فصل ──
    async updateChapter(id: string, data: Partial<{
        title: string;
        description: string;
        chapterOrder: number;
        isPublished: boolean;
    }>) {
        const [existing] = await db
            .select()
            .from(chapters)
            .where(eq(chapters.id, id))
            .limit(1);

        if (!existing) {
            return { success: false, error: 'فصل یافت نشد' };
        }

        // ── اگه order عوض شده ──
        if (data.chapterOrder !== undefined && data.chapterOrder !== existing.chapterOrder) {
            await db
                .update(chapters)
                .set({ chapterOrder: sql`${chapters.chapterOrder} + 1` })
                .where(and(
                    eq(chapters.courseId, existing.courseId),
                    sql`${chapters.chapterOrder} >= ${data.chapterOrder}`,
                    sql`${chapters.id} != ${id}`
                ));
        }

        const [updated] = await db
            .update(chapters)
            .set({
                ...data,
                updatedAt: new Date(),
            })
            .where(eq(chapters.id, id))
            .returning();

        return { success: true, data: updated };
    }

    // ── حذف فصل ──
    async removeChapter(id: string) {
        const [existing] = await db
            .select()
            .from(chapters)
            .where(eq(chapters.id, id))
            .limit(1);

        if (!existing) {
            return { success: false, error: 'فصل یافت نشد' };
        }

        // ── جلسات این فصل: chapterId = null ──
        await db
            .update(sessions)
            .set({ chapterId: null })
            .where(eq(sessions.chapterId, id));

        // ── حذف فصل ──
        await db.delete(chapters).where(eq(chapters.id, id));

        return { success: true, message: 'فصل حذف شد' };
    }
}