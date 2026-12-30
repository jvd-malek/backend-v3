import { db } from '../../db/index.js';
import { styles, courses, workshops, articles, users, categories, sessions } from '../../db/schema/index.js';
import { eq, and, desc, asc, sql, type SQL } from 'drizzle-orm';

export interface CreateStyleData {
  name: string;
  slug: string;
  description?: string;
  thumbnail?: string;
  order?: number;
  isActive?: boolean;
  projectId: string;
}

export interface UpdateStyleData {
  name?: string;
  slug?: string;
  description?: string;
  thumbnail?: string;
  order?: number;
  isActive?: boolean;
}

export class StyleService {

  // ── لیست استایل‌ها ──
  async list(projectId: string) {
    const data = await db
      .select({
        id: styles.id,
        name: styles.name,
        slug: styles.slug,
        description: styles.description,
        thumbnail: styles.thumbnail,
        order: styles.order,
        isActive: styles.isActive,
        createdAt: styles.createdAt,
        updatedAt: styles.updatedAt,
        coursesCount: sql<number>`COUNT(DISTINCT ${courses.id})`,
        workshopsCount: sql<number>`COUNT(DISTINCT ${workshops.id})`,
        articlesCount: sql<number>`COUNT(DISTINCT ${articles.id})`,
      })
      .from(styles)
      .leftJoin(courses, and(
        eq(courses.styleId, styles.id),
        eq(courses.isPublished, true)
      ))
      .leftJoin(workshops, and(
        eq(workshops.styleId, styles.id),
        eq(workshops.isPublished, true)
      ))
      .leftJoin(articles, and(
        eq(articles.styleId, styles.id),
        eq(articles.isPublished, true)
      ))
      .where(and(
        eq(styles.projectId, projectId),
        eq(styles.isActive, true)
      ))
      .groupBy(styles.id)
      .orderBy(asc(styles.order));

    const result = data.map(item => ({
      ...item,
      coursesCount: Number(item.coursesCount || 0),
      workshopsCount: Number(item.workshopsCount || 0),
      articlesCount: Number(item.articlesCount || 0),
      totalContent: Number(item.coursesCount || 0) + Number(item.workshopsCount || 0) + Number(item.articlesCount || 0),
    }));

    return { success: true, data: result };
  }

  // ── ادمین: لیست همه (فعال + غیرفعال) ──
  async listForAdmin(projectId: string, isActive?: boolean) {
    const conditions: SQL[] = [eq(styles.projectId, projectId)];
    if (isActive !== undefined) {
      conditions.push(eq(styles.isActive, isActive));
    }

    const data = await db
      .select({
        id: styles.id,
        name: styles.name,
        slug: styles.slug,
        description: styles.description,
        thumbnail: styles.thumbnail,
        order: styles.order,
        isActive: styles.isActive,
        createdAt: styles.createdAt,
        updatedAt: styles.updatedAt,
        coursesCount: sql<number>`COUNT(DISTINCT ${courses.id})`,
        workshopsCount: sql<number>`COUNT(DISTINCT ${workshops.id})`,
        articlesCount: sql<number>`COUNT(DISTINCT ${articles.id})`,
      })
      .from(styles)
      .leftJoin(courses, eq(courses.styleId, styles.id))
      .leftJoin(workshops, eq(workshops.styleId, styles.id))
      .leftJoin(articles, eq(articles.styleId, styles.id))
      .where(and(...conditions))
      .groupBy(styles.id)
      .orderBy(asc(styles.order), desc(styles.createdAt));

    const result = data.map((item) => ({
      ...item,
      coursesCount: Number(item.coursesCount || 0),
      workshopsCount: Number(item.workshopsCount || 0),
      articlesCount: Number(item.articlesCount || 0),
      totalContent:
        Number(item.coursesCount || 0) +
        Number(item.workshopsCount || 0) +
        Number(item.articlesCount || 0),
    }));

    return { success: true, data: result };
  }

  // ── دریافت استایل با اسلاگ ──
  async getBySlug(slug: string, projectId: string) {
    const [style] = await db
      .select()
      .from(styles)
      .where(and(
        eq(styles.slug, slug),
        eq(styles.projectId, projectId)
      ))
      .limit(1);

    if (!style) {
      return { success: false, error: 'Style not found' };
    }

    return { success: true, data: style };
  }

  // ── دریافت استایل با ID ──
  async getById(id: string, projectId: string) {
    const [style] = await db
      .select()
      .from(styles)
      .where(and(
        eq(styles.id, id),
        eq(styles.projectId, projectId)
      ))
      .limit(1);

    if (!style) {
      return { success: false, error: 'Style not found' };
    }

    return { success: true, data: style };
  }

  // ── دریافت دوره‌های یک استایل ──
  async getCoursesByStyle(styleId: string, projectId: string, limit?: number) {
    const query = db
      .select({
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
          avatar: users.avatar,
        },
        category: {
          id: categories.id,
          name: categories.name,
          slug: categories.slug,
        },
        sessionsCount: sql<number>`(
        SELECT COUNT(*) FROM ${sessions} 
        WHERE ${sessions.courseId} = ${courses.id} 
        AND ${sessions.isPublished} = true
      )`,
      })
      .from(courses)
      .leftJoin(users, eq(courses.instructorId, users.id))
      .leftJoin(categories, eq(courses.categoryId, categories.id))
      .where(and(
        eq(courses.styleId, styleId),
        eq(courses.projectId, projectId),
        eq(courses.isPublished, true)
      ))
      .orderBy(desc(courses.createdAt));

    if (limit) {
      query.limit(limit);
    }

    const data = await query;
    return { success: true, data };
  }

  // ── دریافت مقالات یک استایل (با اطلاعات نویسنده) ──
  async getArticlesByStyle(styleId: string, projectId: string, limit?: number) {
    const query = db
      .select({
        id: articles.id,
        title: articles.title,
        slug: articles.slug,
        description: articles.description,
        thumbnail: articles.thumbnail,
        views: articles.views,
        readTime: articles.readTime,
        createdAt: articles.createdAt,
        updatedAt: articles.updatedAt,
        rating: articles.rating,
        ratingCount: articles.ratingCount,
        author: {
          id: users.id,
          name: users.name,
          avatar: users.avatar,
        },
        category: {
          id: categories.id,
          name: categories.name,
          slug: categories.slug,
        },
      })
      .from(articles)
      .leftJoin(users, eq(articles.authorId, users.id))
      .leftJoin(categories, eq(articles.categoryId, categories.id))
      .where(and(
        eq(articles.styleId, styleId),
        eq(articles.projectId, projectId),
        eq(articles.isPublished, true)
      ))
      .orderBy(desc(articles.createdAt));

    if (limit) {
      query.limit(limit);
    }

    const data = await query;
    return { success: true, data };
  }

  // ── دریافت ورکشاپ‌های یک استایل (با اطلاعات مدرس) ──
  async getWorkshopsByStyle(styleId: string, projectId: string, limit?: number) {
    const query = db
      .select({
        id: workshops.id,
        title: workshops.title,
        slug: workshops.slug,
        description: workshops.description,
        thumbnail: workshops.thumbnail,
        price: workshops.price,
        discountPercent: workshops.discountPercent,
        discountExpiresAt: workshops.discountExpiresAt,
        maxCapacity: workshops.maxCapacity,
        currentEnrollment: workshops.currentEnrollment,
        startDate: workshops.startDate,
        endDate: workshops.endDate,
        location: workshops.location,
        status: workshops.status,
        rating: workshops.rating,
        ratingCount: workshops.ratingCount,
        createdAt: workshops.createdAt,
        updatedAt: workshops.updatedAt,
        instructor: {
          id: users.id,
          name: users.name,
          avatar: users.avatar,
        },
      })
      .from(workshops)
      .leftJoin(users, eq(workshops.instructorId, users.id))
      .where(and(
        eq(workshops.styleId, styleId),
        eq(workshops.projectId, projectId),
        eq(workshops.isPublished, true)
      ))
      .orderBy(desc(workshops.createdAt));

    if (limit) {
      query.limit(limit);
    }

    const data = await query;
    return { success: true, data };
  }
  // ── دریافت همه محتوای یک استایل ──
  async getFullStyleContent(styleId: string, projectId: string, limit?: number) {
    const [style, coursesData, workshopsData, articlesData] = await Promise.all([
      this.getById(styleId, projectId),
      this.getCoursesByStyle(styleId, projectId, limit),
      this.getWorkshopsByStyle(styleId, projectId, limit),
      this.getArticlesByStyle(styleId, projectId, limit),
    ]);

    if (!style.success) return style;

    return {
      success: true,
      data: {
        style: style.data,
        courses: coursesData.data,
        workshops: workshopsData.data,
        articles: articlesData.data,
      },
    };
  }

  // ── ایجاد استایل ──
  async create(data: CreateStyleData) {
    const [created] = await db
      .insert(styles)
      .values({
        name: data.name,
        slug: data.slug,
        description: data.description,
        thumbnail: data.thumbnail,
        order: data.order || 0,
        isActive: data.isActive !== undefined ? data.isActive : true,
        projectId: data.projectId,
      })
      .returning();

    return { success: true, data: created };
  }

  // ── بروزرسانی استایل ──
  async update(id: string, projectId: string, data: UpdateStyleData) {
    const [existing] = await db
      .select()
      .from(styles)
      .where(and(
        eq(styles.id, id),
        eq(styles.projectId, projectId)
      ))
      .limit(1);

    if (!existing) {
      return { success: false, error: 'Style not found' };
    }

    const [updated] = await db
      .update(styles)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(styles.id, id))
      .returning();

    return { success: true, data: updated };
  }

  // ── حذف استایل ──
  async remove(id: string, projectId: string) {
    const [existing] = await db
      .select()
      .from(styles)
      .where(and(
        eq(styles.id, id),
        eq(styles.projectId, projectId)
      ))
      .limit(1);

    if (!existing) {
      return { success: false, error: 'Style not found' };
    }

    // ── به‌روزرسانی لینک‌ها ──
    await db
      .update(courses)
      .set({ styleId: null })
      .where(eq(courses.styleId, id));

    await db
      .update(workshops)
      .set({ styleId: null })
      .where(eq(workshops.styleId, id));

    await db
      .update(articles)
      .set({ styleId: null })
      .where(eq(articles.styleId, id));

    await db
      .delete(styles)
      .where(eq(styles.id, id));

    return { success: true, message: 'Style deleted' };
  }
}