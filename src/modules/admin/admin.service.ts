import { db } from '../../db/index.js';
import {
  orders, orderItems,
  enrollments,
  courses, products, articles,
  users, inventoryLogs,
  coupons, couponUsages,
  userSubscriptions,
  categories,
} from '../../db/schema/index.js';
import { eq, and, sql, desc, gte, lte, lt, inArray, or, ilike } from 'drizzle-orm';
import { BannerService } from '../banner/banner.service.js';
import { OrderService } from '../order/order.service.js';

export class AdminService {
  private bannerService = new BannerService();

  // ── Sales Report ──
  async getSalesReport(projectId: string, from?: string, to?: string, page = 1, limit = 10) {
    const conditions = [eq(orders.projectId, projectId)];
    if (from) conditions.push(gte(orders.createdAt, new Date(from)));
    if (to) conditions.push(lte(orders.createdAt, new Date(to)));

    // ── 🆕 فقط سفارشات معتبر (paid, processing, shipped, delivered) ──
    const validStatuses: Array<'paid' | 'processing' | 'shipped' | 'delivered'> = [
      'paid',
      'processing',
      'shipped',
      'delivered',
    ];
    conditions.push(inArray(orders.status, validStatuses as any));

    const where = and(...conditions);

    // ── خلاصه فروش (فقط سفارشات معتبر) ──
    const totalOrders = await db
      .select({
        count: sql<number>`count(*)`,
        revenue: sql<number>`coalesce(sum(final_price),0)`,
      })
      .from(orders)
      .where(where);

    const avgValue = await db
      .select({ avg: sql<number>`coalesce(avg(final_price),0)` })
      .from(orders)
      .where(where);

    // ── 🆕 سفارشات به تفکیک وضعیت (همه وضعیت‌ها، برای نمودار) ──
    // نکته: اینجا فیلتر نمی‌کنیم چون نمودار همه وضعیت‌ها رو نشون می‌ده
    const statusConditions = [eq(orders.projectId, projectId)];
    if (from) statusConditions.push(gte(orders.createdAt, new Date(from)));
    if (to) statusConditions.push(lte(orders.createdAt, new Date(to)));
    const statusWhere = and(...statusConditions);

    const ordersByStatus = await db
      .select({
        status: orders.status,
        count: sql<number>`count(*)`,
      })
      .from(orders)
      .where(statusWhere)
      .groupBy(orders.status);

    // ── درآمد روزانه (فقط سفارشات معتبر) ──
    const revenueByDay = await db
      .select({
        date: sql<string>`DATE(created_at)`,
        revenue: sql<number>`sum(final_price)`,
      })
      .from(orders)
      .where(where)   // ← where شامل فیلتر معتبر
      .groupBy(sql`DATE(created_at)`)
      .orderBy(sql`DATE(created_at)`);

    // ── روش‌های پرداخت (فقط سفارشات معتبر) ──
    const topPaymentMethods = await db
      .select({
        method: orders.paymentMethod,
        count: sql<number>`count(*)`,
      })
      .from(orders)
      .where(where)   // ← where شامل فیلتر معتبر
      .groupBy(orders.paymentMethod);

    // ── لیست سفارشات (همه، بدون فیلتر) ──
    const listWhere = and(...statusConditions);   // ← فقط project + date
    const offset = (page - 1) * limit;
    const orderList = await db
      .select()
      .from(orders)
      .where(listWhere)
      .limit(limit)
      .offset(offset)
      .orderBy(desc(orders.createdAt));

    const totalCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(listWhere);

    const total = Number(totalCount[0]?.count || 0);

    return {
      success: true,
      data: {
        summary: {
          totalOrders: Number(totalOrders[0]?.count || 0),
          totalRevenue: Number(totalOrders[0]?.revenue || 0),
          averageOrderValue: Number(avgValue[0]?.avg || 0),
        },
        ordersByStatus,
        revenueByDay,
        topPaymentMethods,
        orders: orderList,
      },
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ── Enrollments Report ──
  async getEnrollmentsReport(projectId: string, from?: string, to?: string, courseId?: string) {
    const conditions = [eq(courses.projectId, projectId)];
    if (from) conditions.push(gte(enrollments.enrolledAt, new Date(from)));
    if (to) conditions.push(lte(enrollments.enrolledAt, new Date(to)));
    if (courseId) conditions.push(eq(enrollments.courseId, courseId));
    const where = and(...conditions);

    const total = await db
      .select({ count: sql<number>`count(*)` }).from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .where(where);

    const bySource = await db
      .select({ source: enrollments.source, count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .where(where)
      .groupBy(enrollments.source);

    const topCourses = await db
      .select({ courseId: enrollments.courseId, count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .where(where)
      .groupBy(enrollments.courseId)
      .orderBy(sql`count(*) desc`)
      .limit(10);

    const enrollmentsByDay = await db
      .select({ date: sql<string>`DATE(enrolled_at)`, count: sql<number>`count(*)` })
      .from(enrollments)
      .innerJoin(courses, eq(enrollments.courseId, courses.id))
      .where(where)
      .groupBy(sql`DATE(enrolled_at)`)
      .orderBy(sql`DATE(enrolled_at)`);

    return {
      success: true,
      data: {
        totalEnrollments: Number(total[0]?.count || 0),
        bySource,
        topCourses,
        enrollmentsByDay,
      },
    };
  }

  // ── Inventory Report ──
  async getInventoryReport(projectId: string, productId?: string, type?: string, from?: string, to?: string) {
    const conditions = [eq(products.projectId, projectId)];
    if (productId) conditions.push(eq(inventoryLogs.productId, productId));
    if (type) conditions.push(eq(inventoryLogs.type, type as any));
    if (from) conditions.push(gte(inventoryLogs.createdAt, new Date(from)));
    if (to) conditions.push(lte(inventoryLogs.createdAt, new Date(to)));
    const where = and(...conditions);

    const purchased = await db
      .select({
        quantity: sql<number>`coalesce(sum(case when ${inventoryLogs.type}='purchase' then ${inventoryLogs.quantity} else 0 end),0)`,
        cost: sql<number>`coalesce(sum(case when ${inventoryLogs.type}='purchase' then ${inventoryLogs.quantity} * ${inventoryLogs.unitPrice} else 0 end),0)`,
      })
      .from(inventoryLogs)
      .innerJoin(products, eq(inventoryLogs.productId, products.id))
      .where(where);

    const sold = await db
      .select({
        quantity: sql<number>`coalesce(sum(case when ${inventoryLogs.type}='sale' then ${inventoryLogs.quantity} else 0 end),0)`,
      })
      .from(inventoryLogs)
      .innerJoin(products, eq(inventoryLogs.productId, products.id))
      .where(where);

    const adjustments = await db
      .select({
        quantity: sql<number>`coalesce(sum(case when ${inventoryLogs.type}='adjustment' then ${inventoryLogs.quantity} else 0 end),0)`,
      })
      .from(inventoryLogs)
      .innerJoin(products, eq(inventoryLogs.productId, products.id))
      .where(where);

    const logsByDay = await db
      .select({
        date: sql<string>`DATE(${inventoryLogs.createdAt})`,
        type: inventoryLogs.type,
        quantity: sql<number>`sum(${inventoryLogs.quantity})`,
      })
      .from(inventoryLogs)
      .innerJoin(products, eq(inventoryLogs.productId, products.id))
      .where(where)
      .groupBy(sql`DATE(${inventoryLogs.createdAt})`, inventoryLogs.type)
      .orderBy(sql`DATE(${inventoryLogs.createdAt})`);

    return {
      success: true,
      data: {
        totalPurchased: { quantity: Number(purchased[0]?.quantity || 0), cost: Number(purchased[0]?.cost || 0) },
        totalSold: { quantity: Number(sold[0]?.quantity || 0) },
        totalAdjustments: { quantity: Number(adjustments[0]?.quantity || 0) },
        logsByDay,
      },
    };
  }

  // ── Users Report ──
  async getUsersReport(from?: string, to?: string) {
    const totalUsers = await db.select({ count: sql<number>`count(*)` }).from(users);
    const conditions: any[] = [];
    if (from) conditions.push(gte(users.createdAt, new Date(from)));
    if (to) conditions.push(lte(users.createdAt, new Date(to)));
    const newUsers = await db
      .select({ count: sql<number>`count(*)` }).from(users).where(conditions.length ? and(...conditions) : undefined);

    const byRole = await db
      .select({ role: users.role, count: sql<number>`count(*)` })
      .from(users)
      .groupBy(users.role);

    const activeSubscriptions = await db
      .select({ count: sql<number>`count(*)` }).from(userSubscriptions)
      .where(and(eq(userSubscriptions.isActive, true), gte(userSubscriptions.endDate, new Date())));

    const usersByDay = await db
      .select({ date: sql<string>`DATE(created_at)`, count: sql<number>`count(*)` })
      .from(users)
      .groupBy(sql`DATE(created_at)`)
      .orderBy(sql`DATE(created_at)`);

    return {
      success: true,
      data: {
        totalUsers: Number(totalUsers[0]?.count || 0),
        newUsers: Number(newUsers[0]?.count || 0),
        byRole,
        activeSubscriptions: Number(activeSubscriptions[0]?.count || 0),
        usersByDay,
      },
    };
  }

  // ── Top Courses ──
  async getTopCourses(projectId: string) {
    const data = await db
      .select({
        id: courses.id,
        title: courses.title,
        enrollmentCount: courses.enrollmentCount,
        rating: courses.rating,
      })
      .from(courses)
      .where(eq(courses.projectId, projectId))
      .orderBy(desc(courses.enrollmentCount))
      .limit(10);
    return { success: true, data };
  }

  // ── Top Products ──
  async getTopProducts(projectId: string) {
    const data = await db
      .select({
        id: orderItems.targetId,
        count: sql<number>`count(*)`,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(and(eq(orderItems.targetType, 'product'), eq(orders.projectId, projectId)))
      .groupBy(orderItems.targetId)
      .orderBy(sql`count(*) desc`)
      .limit(10);
    return { success: true, data };
  }

  // ── Top Articles ──
  async getTopArticles(projectId: string) {
    const data = await db
      .select({ id: articles.id, title: articles.title, views: articles.views })
      .from(articles)
      .where(eq(articles.projectId, projectId))
      .orderBy(desc(articles.views))
      .limit(10);
    return { success: true, data };
  }

  // ── Coupons Report ──
  async getCouponsReport(projectId: string) {
    const totalCoupons = await db.select({ count: sql<number>`count(*)` }).from(coupons).where(eq(coupons.projectId, projectId));
    const activeCoupons = await db
      .select({ count: sql<number>`count(*)` }).from(coupons)
      .where(and(eq(coupons.isActive, true), eq(coupons.projectId, projectId)));
    const totalUsed = await db.select({ count: sql<number>`count(*)` }).from(couponUsages);
    const topCoupons = await db
      .select({
        couponId: couponUsages.couponId,
        code: coupons.code,
        description: coupons.description,
        count: sql<number>`count(*)`,
      })
      .from(couponUsages)
      .innerJoin(coupons, eq(couponUsages.couponId, coupons.id))
      .where(eq(coupons.projectId, projectId))
      .groupBy(couponUsages.couponId, coupons.code, coupons.description)
      .orderBy(sql`count(*) desc`)
      .limit(10);

    return {
      success: true,
      data: {
        totalCoupons: Number(totalCoupons[0]?.count || 0),
        activeCoupons: Number(activeCoupons[0]?.count || 0),
        totalUsed: Number(totalUsed[0]?.count || 0),
        topCoupons,
      },
    };
  }

  // ── Low Stock ──
  async getLowStock(projectId: string, threshold = 5) {
    const data = await db
      .select()
      .from(products)
      .where(and(eq(products.projectId, projectId), lt(products.totalStock, threshold)))
      .orderBy(products.totalStock);
    return { success: true, data };
  }

  // ── Category Discount with Auto Banner ──
  async applyCategoryDiscount(projectId: string, categoryId: string, discountPercent: number, expiresAt?: Date) {
    // ── ۱. دریافت اطلاعات دسته‌بندی ──
    const [category] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.projectId, projectId)))
      .limit(1);

    if (!category) {
      return { success: false, error: 'Category not found' };
    }

    // ── ۲. اعمال تخفیف روی محصولات ──
    await db
      .update(products)
      .set({
        discountPercent,
        discountExpiresAt: expiresAt || null,
      })
      .where(and(eq(products.categoryId, categoryId), eq(products.projectId, projectId)));

    // ── ۳. تعداد محصولات تخفیف‌دار ──
    const productCount = await db
      .select({ count: sql<number>`count(*)` })
      .from(products)
      .where(and(
        eq(products.categoryId, categoryId),
        eq(products.projectId, projectId),
        sql`${products.discountPercent} IS NOT NULL`,
        sql`${products.discountPercent} > 0`
      ))
      .then(res => res[0]); // ← گرفتن اولین رکورد

    // ── استفاده ──
    const count = productCount?.count || 0;

    // ── ۴. ایجاد بنر خودکار ──
    const bannerData = {
      title: `🔥 تخفیف ویژه ${category.name}`,
      description: `${Number(count)} محصول با تخفیف ویژه`,
      type: 'category_discount' as const,
      position: 'home_top' as const,
      linkUrl: `/products?category=${categoryId}&hasDiscount=true`,
      expiresAt: expiresAt ? expiresAt.toISOString() : null,   // ← Date → ISO string
      projectId,
    };

    await this.bannerService.create(bannerData);

    return {
      success: true,
      message: `Discount applied to all products in category ${categoryId}`,
      data: {
        category: category.name,
        discountPercent,
        productCount: Number(count),
      },
    };
  }

  async searchUsers(query: string) {
    const term = `%${query}%`;
    const results = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
      })
      .from(users)
      .where(
        or(
          ilike(users.name, term),
          ilike(users.phone, term)
        )
      )
      .limit(10);

    return { success: true, data: results };
  }

  async createUserByAdmin(data: {
    name: string;
    phone: string;
    address?: string;
    city?: string;
    province?: string;
    postalCode?: string;
  }) {
    // ── چک تکراری ──
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.phone, data.phone))
      .limit(1);

    if (existing) {
      return { success: false, error: 'کاربری با این شماره قبلاً ثبت شده' };
    }

    // ── ثبت کاربر ──
    const [created] = await db
      .insert(users)
      .values({
        name: data.name.trim(),
        phone: data.phone,
        role: 'student',
        // ── 🆕 آدرس (اختیاری) ──
        address: data.address?.trim() || null,
        city: data.city?.trim() || null,
        province: data.province?.trim() || null,
        postalCode: data.postalCode?.trim() || null,
      })
      .returning();

    return {
      success: true,
      data: {
        id: created.id,
        name: created.name,
        phone: created.phone,
        address: created.address,
        city: created.city,
        province: created.province,
        postalCode: created.postalCode,
      },
    };
  }

  async createManualOrder(
    projectId: string,
    adminId: string,
    data: {
      userId: string;
      items: Array<{
        targetType: string;
        targetId: string;
        quantity: number;
        variantOptions?: string[];
      }>;
      address?: string;
      city?: string;
      province?: string;
      postalCode?: string;
      notes?: string;
    }
  ) {
    // ── استفاده از OrderService برای resolve ──
    const orderService = new OrderService();

    // ── ساخت سفارش با paymentMethod: 'manual' ──
    const result = await orderService.create(adminId, projectId, {
      items: data.items,
      paymentMethod: 'manual',
      address: data.address,
      city: data.city,
      province: data.province,
      postalCode: data.postalCode,
      notes: data.notes || `ثبت دستی توسط ادمین - کارت به کارت`,
    });

    if (!result.success) return result;

    // ── اگه manual، مستقیم paid می‌شه ──
    return result;
  }
}