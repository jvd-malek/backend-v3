import { db } from '../../db/index';
import {
  orders, orderItems,
  enrollments,
  courses, products, articles,
  users, inventoryLogs,
  coupons, couponUsages,
  userSubscriptions,
} from '../../db/schema/index';
import { eq, and, sql, desc, gte, lte, lt } from 'drizzle-orm';

export class AdminService {
  // ── Sales Report ──
  async getSalesReport(from?: string, to?: string, page = 1, limit = 10) {
    const conditions = [];
    if (from) conditions.push(gte(orders.createdAt, new Date(from)));
    if (to) conditions.push(lte(orders.createdAt, new Date(to)));
    const where = conditions.length ? and(...conditions) : undefined;

    const totalOrders = await db
      .select({ count: sql<number>`count(*)`, revenue: sql<number>`coalesce(sum(final_price),0)` })
      .from(orders)
      .where(where);

    const avgValue = await db
      .select({ avg: sql<number>`coalesce(avg(final_price),0)` })
      .from(orders)
      .where(where);

    const ordersByStatus = await db
      .select({ status: orders.status, count: sql<number>`count(*)` })
      .from(orders)
      .where(where)
      .groupBy(orders.status);

    const revenueByDay = await db
      .select({ date: sql<string>`DATE(created_at)`, revenue: sql<number>`sum(final_price)` })
      .from(orders)
      .where(where)
      .groupBy(sql`DATE(created_at)`)
      .orderBy(sql`DATE(created_at)`);

    const topPaymentMethods = await db
      .select({ method: orders.paymentMethod, count: sql<number>`count(*)` })
      .from(orders)
      .where(where)
      .groupBy(orders.paymentMethod);

    const offset = (page - 1) * limit;
    const orderList = await db
      .select()
      .from(orders)
      .where(where)
      .limit(limit)
      .offset(offset)
      .orderBy(desc(orders.createdAt));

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
      meta: { page, limit },
    };
  }

  // ── Enrollments Report ──
  async getEnrollmentsReport(from?: string, to?: string, courseId?: string) {
    const conditions = [];
    if (from) conditions.push(gte(enrollments.enrolledAt, new Date(from)));
    if (to) conditions.push(lte(enrollments.enrolledAt, new Date(to)));
    if (courseId) conditions.push(eq(enrollments.courseId, courseId));
    const where = conditions.length ? and(...conditions) : undefined;

    const total = await db
      .select({ count: sql<number>`count(*)` }).from(enrollments).where(where);

    const bySource = await db
      .select({ source: enrollments.source, count: sql<number>`count(*)` })
      .from(enrollments)
      .where(where)
      .groupBy(enrollments.source);

    const topCourses = await db
      .select({ courseId: enrollments.courseId, count: sql<number>`count(*)` })
      .from(enrollments)
      .where(where)
      .groupBy(enrollments.courseId)
      .orderBy(sql`count(*) desc`)
      .limit(10);

    const enrollmentsByDay = await db
      .select({ date: sql<string>`DATE(enrolled_at)`, count: sql<number>`count(*)` })
      .from(enrollments)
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
  async getInventoryReport(productId?: string, type?: string, from?: string, to?: string) {
    const conditions = [];
    if (productId) conditions.push(eq(inventoryLogs.productId, productId));
    if (type) conditions.push(eq(inventoryLogs.type, type as any));
    if (from) conditions.push(gte(inventoryLogs.createdAt, new Date(from)));
    if (to) conditions.push(lte(inventoryLogs.createdAt, new Date(to)));
    const where = conditions.length ? and(...conditions) : undefined;

    const purchased = await db
      .select({
        quantity: sql<number>`coalesce(sum(case when type='purchase' then quantity else 0 end),0)`,
        cost: sql<number>`coalesce(sum(case when type='purchase' then quantity * unit_price else 0 end),0)`,
      })
      .from(inventoryLogs)
      .where(where);

    const sold = await db
      .select({ quantity: sql<number>`coalesce(sum(case when type='sale' then quantity else 0 end),0)` })
      .from(inventoryLogs)
      .where(where);

    const adjustments = await db
      .select({ quantity: sql<number>`coalesce(sum(case when type='adjustment' then quantity else 0 end),0)` })
      .from(inventoryLogs)
      .where(where);

    const logsByDay = await db
      .select({ date: sql<string>`DATE(created_at)`, type: inventoryLogs.type, quantity: sql<number>`sum(quantity)` })
      .from(inventoryLogs)
      .where(where)
      .groupBy(sql`DATE(created_at)`, inventoryLogs.type)
      .orderBy(sql`DATE(created_at)`);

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
  async getTopCourses() {
    const data = await db
      .select({
        id: courses.id,
        title: courses.title,
        enrollmentCount: courses.enrollmentCount,
        rating: courses.rating,
      })
      .from(courses)
      .orderBy(desc(courses.enrollmentCount))
      .limit(10);
    return { success: true, data };
  }

  // ── Top Products ──
  async getTopProducts() {
    const data = await db
      .select({
        id: orderItems.targetId,
        count: sql<number>`count(*)`,
      })
      .from(orderItems)
      .where(eq(orderItems.targetType, 'product'))
      .groupBy(orderItems.targetId)
      .orderBy(sql`count(*) desc`)
      .limit(10);
    return { success: true, data };
  }

  // ── Top Articles ──
  async getTopArticles() {
    const data = await db
      .select({ id: articles.id, title: articles.title, views: articles.views })
      .from(articles)
      .orderBy(desc(articles.views))
      .limit(10);
    return { success: true, data };
  }

  // ── Coupons Report ──
  async getCouponsReport() {
    const totalCoupons = await db.select({ count: sql<number>`count(*)` }).from(coupons);
    const activeCoupons = await db
      .select({ count: sql<number>`count(*)` }).from(coupons)
      .where(eq(coupons.isActive, true));
    const totalUsed = await db.select({ count: sql<number>`count(*)` }).from(couponUsages);
    const topCoupons = await db
      .select({ couponId: couponUsages.couponId, count: sql<number>`count(*)` })
      .from(couponUsages)
      .groupBy(couponUsages.couponId)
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
  async getLowStock(threshold = 5) {
    const data = await db
      .select()
      .from(products)
      .where(lt(products.stock, threshold))
      .orderBy(products.stock);
    return { success: true, data };
  }

  // ── Category Discount ──
  async applyCategoryDiscount(categoryId: string, discountPercent: number, expiresAt?: Date) {
    await db
      .update(products)
      .set({
        discountPercent,
        discountExpiresAt: expiresAt || null,
      })
      .where(eq(products.categoryId, categoryId));
    return { success: true, message: `Discount applied to all products in category ${categoryId}` };
  }
}
