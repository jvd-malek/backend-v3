import { db } from '../../db/index.js';
import { workshops, workshopEnrollments, users, categories, instructorProfiles } from '../../db/schema/index.js';
import { eq, and, desc, gte, lte, sql, asc, type SQL, inArray } from 'drizzle-orm';
import { buildSearchWithRank } from '../../utils/search.js';
import { buildDiscountCondition, buildPriceRangeCondition } from '../../utils/conditions.js';
import { sendNotification, NotificationTemplates } from '../../utils/notification.js';

// ── Query Interface ──
export interface WorkshopQuery {
  page: number;
  limit: number;
  sort?: string;
  status?: string;
  instructorId?: string;
  fromDate?: string;
  toDate?: string;
  projectId: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  hasDiscount?: boolean;
  hasCapacity?: boolean;
  minRating?: number;
  category?: string;
}

// ── Create Workshop Data ──
export interface CreateWorkshopData {
  title: string;
  slug: string;
  description?: string;
  thumbnail?: string;
  price: number;
  maxCapacity?: number;
  startDate: Date;
  endDate: Date;
  location?: string;
  requirements?: string;
  projectId: string;
  instructorId: string;
  categoryId: string;
  discountPercent?: number;
  discountExpiresAt?: Date;
  styleId?: string;
  isPublished?: boolean;
}

// ── Update Workshop Data ──
export interface UpdateWorkshopData {
  title?: string;
  slug?: string;
  description?: string;
  thumbnail?: string;
  price?: number;
  maxCapacity?: number | null;
  startDate?: Date;
  endDate?: Date;
  location?: string;
  requirements?: string;
  status?: 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled';
  isPublished?: boolean;
  categoryId?: string;
  instructorId?: string;
  discountPercent?: number | null;
  discountExpiresAt?: Date | null;
  styleId?: string | null;
}

// ── Service ──
export class WorkshopService {

  // ── Helpers for notifications ──
  private async notifyWorkshopEnrollment(
    userId: string,
    workshopTitle: string,
    projectId: string,
    workshopId: string,
    isFree: boolean
  ) {
    // ── به کاربر ──
    await sendNotification({
      userId,
      projectId,
      ...NotificationTemplates.workshopEnrolled(workshopTitle),
      targetType: 'workshop',
      targetId: workshopId,
    });

    // ── به مدرس ──
    const [workshop] = await db
      .select({ instructorId: workshops.instructorId })
      .from(workshops)
      .where(eq(workshops.id, workshopId))
      .limit(1);

    if (workshop) {
      const [user] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      await sendNotification({
        userId: workshop.instructorId,
        projectId,
        title: '👤 ثبت‌نام جدید در کلاس شما',
        body: `${user?.name || 'کاربر'} در کلاس "${workshopTitle}" ثبت‌نام کرد.`,
        type: 'workshop',
        targetType: 'workshop',
        targetId: workshopId,
      });
    }
  }

  private async notifyWorkshopCancelled(workshop: any, projectId: string) {
    // ── به همه کاربرانی که ثبت‌نام کردن ──
    const enrollments = await db
      .select({ userId: workshopEnrollments.userId })
      .from(workshopEnrollments)
      .where(eq(workshopEnrollments.workshopId, workshop.id));

    for (const enrollment of enrollments) {
      await sendNotification({
        userId: enrollment.userId,
        projectId,
        ...NotificationTemplates.workshopCancelled(workshop.title),
        targetType: 'workshop',
        targetId: workshop.id,
      });
    }
  }

  private async notifyWorkshopRescheduled(workshop: any, newDate: Date, projectId: string) {
    // ── به همه کاربرانی که ثبت‌نام کردن ──
    const enrollments = await db
      .select({ userId: workshopEnrollments.userId })
      .from(workshopEnrollments)
      .where(eq(workshopEnrollments.workshopId, workshop.id));

    const formattedDate = newDate.toLocaleDateString('fa-IR');

    for (const enrollment of enrollments) {
      await sendNotification({
        userId: enrollment.userId,
        projectId,
        ...NotificationTemplates.workshopRescheduled(workshop.title, formattedDate),
        targetType: 'workshop',
        targetId: workshop.id,
      });
    }
  }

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

  // ── لیست کلاس‌ها ──
  async list(query: WorkshopQuery) {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const offset = (page - 1) * limit;

    const conditions: SQL[] = [
      eq(workshops.isPublished, true),
      eq(workshops.projectId, query.projectId),
    ];

    if (query.category) {
      const subCategoryIds = await this.getAllSubCategoryIds(query.category);
      const allIds = [query.category, ...subCategoryIds];
      conditions.push(inArray(workshops.categoryId, allIds));
    }
    if (query.status) conditions.push(eq(workshops.status, query.status as any));
    if (query.instructorId) conditions.push(eq(workshops.instructorId, query.instructorId));
    if (query.fromDate) conditions.push(gte(workshops.startDate, new Date(query.fromDate)));
    if (query.toDate) conditions.push(lte(workshops.startDate, new Date(query.toDate)));

    // ── قیمت ──
    const priceConditions = buildPriceRangeCondition(workshops, query.minPrice, query.maxPrice);
    conditions.push(...priceConditions);

    // ── تخفیف ──
    if (query.hasDiscount) {
      conditions.push(buildDiscountCondition(workshops));
    }

    // ── ظرفیت ──
    if (query.hasCapacity) {
      conditions.push(
        sql`(${workshops.maxCapacity} IS NULL OR ${workshops.currentEnrollment} < ${workshops.maxCapacity})`
      );
    }

    // ── ریتینگ ──
    if (query.minRating !== undefined) {
      conditions.push(gte(workshops.rating, query.minRating));
    }

    // ── جستجو ──
    let rank: SQL | undefined;
    if (query.search && query.search.trim().length > 0) {
      const searchResult = buildSearchWithRank(query.search, {
        title: workshops.title,
        description: workshops.description,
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
        case 'newest':
          orderBy = desc(workshops.startDate);
          break;
        case 'oldest':
          orderBy = asc(workshops.startDate);
          break;
        case 'price_asc':
          orderBy = asc(workshops.price);
          break;
        case 'price_desc':
          orderBy = desc(workshops.price);
          break;
        case 'capacity_asc':
          orderBy = asc(workshops.currentEnrollment);
          break;
        case 'capacity_desc':
          orderBy = desc(workshops.currentEnrollment);
          break;
        case 'rating':
          orderBy = desc(workshops.rating);
          break;
        default:
          orderBy = desc(workshops.startDate);
      }
    }

    const [data, countResult] = await Promise.all([
      db.select({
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
        instructor: {
          id: users.id,
          name: users.name,
          avatar: users.avatar,
        },
      })
        .from(workshops)
        .leftJoin(users, eq(workshops.instructorId, users.id))
        .where(where)
        .orderBy(orderBy)
        .limit(limit)
        .offset(offset),

      db.select({ count: sql<number>`count(*)` })
        .from(workshops)
        .where(where),
    ]);

    const total = Number(countResult[0]?.count || 0);

    return {
      success: true,
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  // ── دریافت جزئیات کلاس با ID ──
  async getById(id: string, projectId: string, userId?: string) {
    const [workshop] = await db
      .select({
        id: workshops.id,
        title: workshops.title,
        slug: workshops.slug,
        description: workshops.description,
        thumbnail: workshops.thumbnail,
        price: workshops.price,
        maxCapacity: workshops.maxCapacity,
        currentEnrollment: workshops.currentEnrollment,
        startDate: workshops.startDate,
        endDate: workshops.endDate,
        location: workshops.location,
        requirements: workshops.requirements,
        status: workshops.status,
        isPublished: workshops.isPublished,
        createdAt: workshops.createdAt,
        updatedAt: workshops.updatedAt,
        instructor: {
          id: users.id,
          name: users.name,
          phone: users.phone,
          email: users.email,
          avatar: users.avatar,
          bio: users.bio,
        },
      })
      .from(workshops)
      .leftJoin(users, eq(workshops.instructorId, users.id))
      .where(and(eq(workshops.id, id), eq(workshops.projectId, projectId)))
      .limit(1);

    if (!workshop) {
      return { success: false, error: 'Workshop not found' };
    }

    // ── گرفتن پروفایل مدرس ──
    let profile = undefined;
    if (workshop.instructor) {
      const [profileData] = await db
        .select()
        .from(instructorProfiles)
        .where(eq(instructorProfiles.userId, workshop.instructor.id))
        .limit(1);
      profile = profileData;
    }

    // ── بررسی ثبت‌نام کاربر ──
    let isEnrolled = false;
    let enrollmentStatus: 'pending' | 'confirmed' | 'cancelled' | null = null;

    if (userId) {
      const [enrollment] = await db
        .select()
        .from(workshopEnrollments)
        .where(and(
          eq(workshopEnrollments.workshopId, id),
          eq(workshopEnrollments.userId, userId)
        ))
        .limit(1);

      if (enrollment) {
        isEnrolled = true;
        enrollmentStatus = enrollment.status;
      }
    }

    // محاسبه ظرفیت باقی‌مانده
    const currentEnrollment = workshop.currentEnrollment ?? 0;
    const remainingSeats = workshop.maxCapacity
      ? workshop.maxCapacity - currentEnrollment
      : undefined;

    return {
      success: true,
      data: {
        ...workshop,
        instructor: workshop.instructor
          ? {
            ...workshop.instructor,
            instructorProfile: profile,
          }
          : null,
        currentEnrollment,
        isEnrolled,
        enrollmentStatus,
        remainingSeats,
      },
    };
  }

  // ── دریافت جزئیات کلاس با Slug ──
  async getBySlug(slug: string, projectId: string, userId?: string) {
    const [workshop] = await db
      .select({
        id: workshops.id,
        title: workshops.title,
        slug: workshops.slug,
        description: workshops.description,
        thumbnail: workshops.thumbnail,
        price: workshops.price,
        maxCapacity: workshops.maxCapacity,
        currentEnrollment: workshops.currentEnrollment,
        startDate: workshops.startDate,
        endDate: workshops.endDate,
        location: workshops.location,
        requirements: workshops.requirements,
        status: workshops.status,
        isPublished: workshops.isPublished,
        createdAt: workshops.createdAt,
        updatedAt: workshops.updatedAt,
        instructor: {
          id: users.id,
          name: users.name,
          phone: users.phone,
          email: users.email,
          avatar: users.avatar,
          bio: users.bio,
        },
      })
      .from(workshops)
      .leftJoin(users, eq(workshops.instructorId, users.id))
      .where(and(eq(workshops.slug, slug), eq(workshops.projectId, projectId)))
      .limit(1);

    if (!workshop) {
      return { success: false, error: 'Workshop not found' };
    }

    // ── گرفتن پروفایل مدرس ──
    let profile = undefined;
    if (workshop.instructor) {
      const [profileData] = await db
        .select()
        .from(instructorProfiles)
        .where(eq(instructorProfiles.userId, workshop.instructor.id))
        .limit(1);
      profile = profileData;
    }

    // ── بررسی ثبت‌نام کاربر ──
    let isEnrolled = false;
    let enrollmentStatus: 'pending' | 'confirmed' | 'cancelled' | null = null;

    if (userId) {
      const [enrollment] = await db
        .select()
        .from(workshopEnrollments)
        .where(and(
          eq(workshopEnrollments.workshopId, workshop.id),
          eq(workshopEnrollments.userId, userId)
        ))
        .limit(1);

      if (enrollment) {
        isEnrolled = true;
        enrollmentStatus = enrollment.status;
      }
    }

    // محاسبه ظرفیت باقی‌مانده
    const currentEnrollment = workshop.currentEnrollment ?? 0;
    const remainingSeats = workshop.maxCapacity
      ? workshop.maxCapacity - currentEnrollment
      : undefined;

    return {
      success: true,
      data: {
        ...workshop,
        instructor: workshop.instructor
          ? {
            ...workshop.instructor,
            instructorProfile: profile,
          }
          : null,
        currentEnrollment,
        isEnrolled,
        enrollmentStatus,
        remainingSeats,
      },
    };
  }

  // ── ایجاد کلاس ──
  async create(data: CreateWorkshopData) {
    const [created] = await db
      .insert(workshops)
      .values({
        title: data.title,
        slug: data.slug,
        description: data.description || null,
        thumbnail: data.thumbnail || null,
        price: data.price,
        maxCapacity: data.maxCapacity || null,
        startDate: data.startDate,
        endDate: data.endDate,
        location: data.location || null,
        requirements: data.requirements || null,
        projectId: data.projectId,
        instructorId: data.instructorId,
        categoryId: data.categoryId,
        discountPercent: data.discountPercent || null,
        discountExpiresAt: data.discountExpiresAt || null,
        styleId: data.styleId || null,
        isPublished: data.isPublished || false,
        status: 'draft',
      })
      .returning();

    return { success: true, data: created };
  }

  // ── بروزرسانی کلاس ──
  async update(id: string, projectId: string, data: UpdateWorkshopData) {
    const [existing] = await db
      .select()
      .from(workshops)
      .where(and(eq(workshops.id, id), eq(workshops.projectId, projectId)))
      .limit(1);

    if (!existing) {
      return { success: false, error: 'Workshop not found' };
    }

    const [updated] = await db
      .update(workshops)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(workshops.id, id))
      .returning();

    // ── اگه کلاس لغو شد ──
    if (data.status === 'cancelled' && existing.status !== 'cancelled') {
      await this.notifyWorkshopCancelled(existing, projectId);
    }

    // ── اگه زمان کلاس تغییر کرد ──
    if (
      data.startDate &&
      data.startDate.getTime() !== existing.startDate.getTime()
    ) {
      await this.notifyWorkshopRescheduled(existing, data.startDate, projectId);
    }

    return { success: true, data: updated };
  }

  // ── حذف کلاس ──
  async remove(id: string, projectId: string) {
    const [deleted] = await db
      .delete(workshops)
      .where(and(eq(workshops.id, id), eq(workshops.projectId, projectId)))
      .returning();

    if (!deleted) {
      return { success: false, error: 'Workshop not found' };
    }

    return { success: true, message: 'Workshop deleted' };
  }

  // ── ثبت‌نام در کلاس ──
  async enroll(workshopId: string, userId: string, orderId?: string, paidPrice?: number) {
    const [workshop] = await db
      .select()
      .from(workshops)
      .where(and(eq(workshops.id, workshopId), eq(workshops.isPublished, true)))
      .limit(1);

    if (!workshop) {
      return { success: false, error: 'Workshop not available' };
    }

    const currentEnrollment = workshop.currentEnrollment ?? 0;
    if (workshop.maxCapacity && currentEnrollment >= workshop.maxCapacity) {
      return { success: false, error: 'Workshop is full' };
    }

    const [existing] = await db
      .select()
      .from(workshopEnrollments)
      .where(and(
        eq(workshopEnrollments.workshopId, workshopId),
        eq(workshopEnrollments.userId, userId)
      ))
      .limit(1);

    if (existing) {
      return { success: false, error: 'You are already enrolled' };
    }

    const isFree = workshop.price === 0;
    const status = isFree ? 'confirmed' : 'pending';

    const [enrollment] = await db.transaction(async (tx) => {
      const [enr] = await tx
        .insert(workshopEnrollments)
        .values({
          workshopId,
          userId,
          orderId: orderId || null,
          paidPrice: paidPrice || workshop.price,
          status,
        })
        .returning();

      await tx
        .update(workshops)
        .set({ currentEnrollment: sql`${workshops.currentEnrollment} + 1` })
        .where(eq(workshops.id, workshopId));

      return [enr];
    });

    // ── نوتیف ──
    await this.notifyWorkshopEnrollment(userId, workshop.title, workshop.projectId, workshopId, isFree);

    return {
      success: true,
      data: enrollment,
      message: isFree ? 'Enrolled successfully' : 'Enrollment pending payment',
    };
  }

  // ── لغو ثبت‌نام ──
  async cancelEnrollment(workshopId: string, userId: string) {
    const [enrollment] = await db
      .select()
      .from(workshopEnrollments)
      .where(and(
        eq(workshopEnrollments.workshopId, workshopId),
        eq(workshopEnrollments.userId, userId)
      ))
      .limit(1);

    if (!enrollment) {
      return { success: false, error: 'Enrollment not found' };
    }

    if (enrollment.status === 'confirmed') {
      return { success: false, error: 'Cannot cancel confirmed enrollment' };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(workshopEnrollments)
        .set({ status: 'cancelled' })
        .where(eq(workshopEnrollments.id, enrollment.id));

      await tx
        .update(workshops)
        .set({ currentEnrollment: sql`${workshops.currentEnrollment} - 1` })
        .where(eq(workshops.id, workshopId));
    });

    return { success: true, message: 'Enrollment cancelled' };
  }

  // ── کلاس‌های من ──
  async myEnrollments(userId: string, projectId: string) {
    const data = await db
      .select({
        enrollment: {
          id: workshopEnrollments.id,
          paidPrice: workshopEnrollments.paidPrice,
          status: workshopEnrollments.status,
          enrolledAt: workshopEnrollments.enrolledAt,
        },
        workshop: {
          id: workshops.id,
          title: workshops.title,
          slug: workshops.slug,
          description: workshops.description,
          thumbnail: workshops.thumbnail,
          price: workshops.price,
          startDate: workshops.startDate,
          endDate: workshops.endDate,
          location: workshops.location,
          status: workshops.status,
        },
        instructor: {
          id: users.id,
          name: users.name,
        },
      })
      .from(workshopEnrollments)
      .leftJoin(workshops, eq(workshopEnrollments.workshopId, workshops.id))
      .leftJoin(users, eq(workshops.instructorId, users.id))
      .where(and(
        eq(workshopEnrollments.userId, userId),
        eq(workshops.projectId, projectId)
      ))
      .orderBy(desc(workshops.startDate));

    return { success: true, data };
  }

  // ── چک کردن مالکیت ──
  async isOwnerOrAdmin(workshopId: string, userId: string, userRole: string): Promise<boolean> {
    if (userRole === 'admin') return true;

    const [workshop] = await db
      .select({ instructorId: workshops.instructorId })
      .from(workshops)
      .where(eq(workshops.id, workshopId))
      .limit(1);

    return workshop?.instructorId === userId;
  }
}