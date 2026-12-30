import { db } from '../../db/index.js';
import { users, instructorProfiles, courses, workshops, articles } from '../../db/schema/index.js';
import { eq, and, desc, sql, type SQL } from 'drizzle-orm';

export interface InstructorQuery {
  page?: number;
  limit?: number;
  projectId: string;
  search?: string;
}

export class InstructorService {

  // ── لیست مدرسین ──
  async list(query: InstructorQuery) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [
      eq(users.role, 'instructor')
    ];

    // ── جستجو ──
    if (query.search && query.search.trim().length > 0) {
      const search = `%${query.search}%`;
      conditions.push(
        sql`${users.name} ILIKE ${search}`
      );
    }

    const where = and(...conditions);

    const data = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        email: users.email,
        avatar: users.avatar,
        bio: users.bio,
        createdAt: users.createdAt,
        instructorProfile: {
          id: instructorProfiles.id,
          resume: instructorProfiles.resume,
          instagram: instructorProfiles.instagram,
          telegram: instructorProfiles.telegram,
          website: instructorProfiles.website,
          specialties: instructorProfiles.specialties,
        },
        coursesCount: sql<number>`(
          SELECT COUNT(*) FROM ${courses} 
          WHERE ${courses.instructorId} = ${users.id} 
          AND ${courses.isPublished} = true
        )`,
        workshopsCount: sql<number>`(
          SELECT COUNT(*) FROM ${workshops} 
          WHERE ${workshops.instructorId} = ${users.id} 
          AND ${workshops.isPublished} = true
        )`,
        articlesCount: sql<number>`(
          SELECT COUNT(*) FROM ${articles} 
          WHERE ${articles.authorId} = ${users.id} 
          AND ${articles.isPublished} = true
        )`,
      })
      .from(users)
      .leftJoin(instructorProfiles, eq(users.id, instructorProfiles.userId))
      .where(where)
      .limit(limit)
      .offset(offset)
      .orderBy(desc(users.createdAt));

    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(where);

    const total = Number(countResult[0]?.count || 0);

    return {
      success: true,
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  // ── دریافت مدرس با ID ──
  async getById(instructorId: string, projectId: string) {
    const [instructor] = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        email: users.email,
        avatar: users.avatar,
        bio: users.bio,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
        instructorProfile: {
          id: instructorProfiles.id,
          resume: instructorProfiles.resume,
          instagram: instructorProfiles.instagram,
          telegram: instructorProfiles.telegram,
          website: instructorProfiles.website,
          specialties: instructorProfiles.specialties,
        },
      })
      .from(users)
      .leftJoin(instructorProfiles, eq(users.id, instructorProfiles.userId))
      .where(and(
        eq(users.id, instructorId),
        eq(users.role, 'instructor')
      ))
      .limit(1);

    if (!instructor) {
      return { success: false, error: 'Instructor not found' };
    }

    return { success: true, data: instructor };
  }

  // ── دریافت پروفایل مدرس (برای صفحات ورکشاپ، دوره، مقاله) ──
  async getProfile(instructorId: string) {
    const [profile] = await db
      .select({
        id: users.id,
        name: users.name,
        avatar: users.avatar,
        bio: users.bio,
        instructorProfile: {
          id: instructorProfiles.id,
          resume: instructorProfiles.resume,
          instagram: instructorProfiles.instagram,
          telegram: instructorProfiles.telegram,
          website: instructorProfiles.website,
          specialties: instructorProfiles.specialties,
        },
      })
      .from(users)
      .leftJoin(instructorProfiles, eq(users.id, instructorProfiles.userId))
      .where(and(
        eq(users.id, instructorId),
        eq(users.role, 'instructor')
      ))
      .limit(1);

    if (!profile) {
      return { success: false, error: 'Instructor not found' };
    }

    return { success: true, data: profile };
  }

  // ── دریافت دوره‌های یک مدرس ──
  async getCourses(instructorId: string, projectId: string, limit?: number) {
    const query = db
      .select()
      .from(courses)
      .where(and(
        eq(courses.instructorId, instructorId),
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

  // ── دریافت ورکشاپ‌های یک مدرس ──
  async getWorkshops(instructorId: string, projectId: string, limit?: number) {
    const query = db
      .select()
      .from(workshops)
      .where(and(
        eq(workshops.instructorId, instructorId),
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

  // ── دریافت مقالات یک مدرس ──
  async getArticles(instructorId: string, projectId: string, limit?: number) {
    const query = db
      .select()
      .from(articles)
      .where(and(
        eq(articles.authorId, instructorId),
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

  // ── دریافت همه محتوای یک مدرس ──
  async getFullContent(instructorId: string, projectId: string, limit?: number) {
    const [profile, courses, workshopsData, articlesData] = await Promise.all([
      this.getProfile(instructorId),
      this.getCourses(instructorId, projectId, limit),
      this.getWorkshops(instructorId, projectId, limit),
      this.getArticles(instructorId, projectId, limit),
    ]);

    if (!profile.success) return profile;

    return {
      success: true,
      data: {
        instructor: profile.data,
        courses: courses.data,
        workshops: workshopsData.data,
        articles: articlesData.data,
      },
    };
  }
}