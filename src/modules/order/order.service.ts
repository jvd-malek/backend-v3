import { db } from '../../db/index.js';
import {
  orders,
  orderItems,
  courses,
  products,
  coupons,
  couponUsages,
  enrollments,
  inventoryLogs,
  subscriptions,
  userSubscriptions,
  workshops,
  workshopEnrollments,
  productVariantOptions,
  productVariants,
  users,
  carts,
  cartItems,
} from '../../db/schema/index.js';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import type { FastifyJWT } from '@fastify/jwt';
import { sendNotification, NotificationTemplates } from '../../utils/notification.js';
import { CouponService } from '../coupon/coupon.service.js';
import { PaymentService } from '../payment/payment.service.js';

// ──────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────

interface OrderItem {
  targetType: string;
  targetId: string;
  quantity: number;
  variantOptions?: string[];
}

interface CreateOrderBody {
  items?: OrderItem[];
  fromCart?: boolean;
  paymentMethod: 'zarinpal' | 'torobpay' | 'manual';
  couponCode?: string;
  notes?: string;
  useAccountAddress?: boolean;
  address?: string;
  postalCode?: string;
  city?: string;
  province?: string;
}

interface ResolvedItem {
  targetType: string;
  targetId: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  title: string;
  variantOptions?: string[];
}

export class OrderService {
  private paymentService = new PaymentService();

  private toRial(amountInToman: number): number {
    return Math.round(amountInToman * 10);
  }

  private async resolveItems(
    projectId: string,
    userId: string,
    items: OrderItem[]
  ): Promise<
    | { success: false; error: string }
    | { success: true; resolvedItems: ResolvedItem[]; totalPrice: number }
  > {
    let totalPrice = 0;
    const resolvedItems: ResolvedItem[] = [];

    for (const item of items) {
      // ── Course ──
      if (item.targetType === 'course') {
        const [course] = await db
          .select()
          .from(courses)
          .where(and(eq(courses.id, item.targetId), eq(courses.projectId, projectId)))
          .limit(1);

        if (!course) return { success: false, error: `Course not found: ${item.targetId}` };
        if (!course.isPublished) return { success: false, error: 'Course is not available' };

        const [alreadyEnrolled] = await db
          .select()
          .from(enrollments)
          .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, item.targetId)))
          .limit(1);

        if (alreadyEnrolled) return { success: false, error: `Already enrolled in: ${course.title}` };

        let price = course.price ?? 0;
        let discount = 0;
        if (course.discountPercent && course.discountExpiresAt && new Date() < course.discountExpiresAt) {
          discount = Math.round(price * course.discountPercent / 100);
          price = price - discount;
        }

        totalPrice += price;
        resolvedItems.push({
          targetType: 'course',
          targetId: item.targetId,
          quantity: 1,
          unitPrice: course.price ?? 0,
          discountAmount: discount,
          title: course.title,
          variantOptions: [],
        });
      }

      // ── Product ──
      else if (item.targetType === 'product') {
        const [product] = await db
          .select()
          .from(products)
          .where(and(eq(products.id, item.targetId), eq(products.projectId, projectId)))
          .limit(1);

        if (!product) return { success: false, error: `Product not found: ${item.targetId}` };
        if (product.status !== 'active') return { success: false, error: `Product is not available: ${product.title}` };

        let price = product.price ?? 0;
        let maxQuantity = product.totalShowStock ?? 0;
        let discount = 0;

        if (item.variantOptions?.length) {
          const options = await db
            .select()
            .from(productVariantOptions)
            .where(inArray(productVariantOptions.id, item.variantOptions));

          const totalModifier = options.reduce((sum, opt) => sum + (opt.priceModifier ?? 0), 0);
          price += totalModifier;

          const minStock = Math.min(...options.map((opt) => opt.showStock ?? 0));
          maxQuantity = minStock;
        }

        if (item.quantity > maxQuantity) {
          return { success: false, error: `Insufficient stock for: ${product.title}` };
        }

        if (product.discountPercent && product.discountExpiresAt && new Date() < product.discountExpiresAt) {
          discount = Math.round(price * product.discountPercent / 100);
          price = price - discount;
        }

        totalPrice += price * item.quantity;
        resolvedItems.push({
          targetType: 'product',
          targetId: item.targetId,
          quantity: item.quantity,
          unitPrice: price,
          discountAmount: discount * item.quantity,
          title: product.title,
          variantOptions: item.variantOptions || [],
        });
      }

      // ── Subscription ──
      else if (item.targetType === 'subscription') {
        const [plan] = await db
          .select()
          .from(subscriptions)
          .where(and(eq(subscriptions.id, item.targetId), eq(subscriptions.projectId, projectId)))
          .limit(1);

        if (!plan) return { success: false, error: 'Subscription plan not found' };
        if (!plan.isActive) return { success: false, error: 'Subscription plan is not active' };

        let price = plan.price ?? 0;
        let discount = 0;
        if (plan.discountPercent) {
          discount = Math.round(price * plan.discountPercent / 100);
          price = price - discount;
        }

        totalPrice += price;
        resolvedItems.push({
          targetType: 'subscription',
          targetId: item.targetId,
          quantity: 1,
          unitPrice: plan.price ?? 0,
          discountAmount: discount,
          title: plan.name,
          variantOptions: [],
        });
      }

      // ── Workshop ──
      else if (item.targetType === 'workshop') {
        const [workshop] = await db
          .select()
          .from(workshops)
          .where(and(eq(workshops.id, item.targetId), eq(workshops.projectId, projectId)))
          .limit(1);

        if (!workshop) return { success: false, error: `Workshop not found: ${item.targetId}` };
        if (!workshop.isPublished) return { success: false, error: 'Workshop is not available' };
        if (workshop.status === 'cancelled' || workshop.status === 'completed') {
          return { success: false, error: 'Workshop is not available' };
        }
        if (workshop.maxCapacity && (workshop.currentEnrollment ?? 0) >= workshop.maxCapacity) {
          return { success: false, error: `Workshop is full: ${workshop.title}` };
        }

        const [existing] = await db
          .select()
          .from(workshopEnrollments)
          .where(and(eq(workshopEnrollments.workshopId, item.targetId), eq(workshopEnrollments.userId, userId)))
          .limit(1);

        if (existing) return { success: false, error: `Already enrolled in: ${workshop.title}` };

        let price = workshop.price ?? 0;
        let discount = 0;

        totalPrice += price;
        resolvedItems.push({
          targetType: 'workshop',
          targetId: item.targetId,
          quantity: 1,
          unitPrice: workshop.price ?? 0,
          discountAmount: discount,
          title: workshop.title,
          variantOptions: [],
        });
      }
    }

    return { success: true, resolvedItems, totalPrice };
  }

  private async resolveCoupon(
    projectId: string,
    userId: string,
    couponCode: string,
    totalPrice: number
  ): Promise<
    | { success: false; error: string }
    | {
      success: true;
      couponId: string;
      discountType: 'percent' | 'fixed';
      discountValue: number;
      finalPrice: number;
      discountAmount: number;
    }
  > {
    const [coupon] = await db
      .select()
      .from(coupons)
      .where(and(eq(coupons.code, couponCode), eq(coupons.isActive, true), eq(coupons.projectId, projectId)))
      .limit(1);

    if (!coupon) return { success: false, error: 'Invalid coupon code' };

    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      return { success: false, error: 'Coupon has expired' };
    }

    if (coupon.maxUses && (coupon.usedCount ?? 0) >= coupon.maxUses) {
      return { success: false, error: 'Coupon usage limit reached' };
    }

    const [alreadyUsed] = await db
      .select()
      .from(couponUsages)
      .where(and(eq(couponUsages.couponId, coupon.id), eq(couponUsages.userId, userId)))
      .limit(1);

    if (alreadyUsed) {
      return { success: false, error: 'You have already used this coupon' };
    }

    if (coupon.maxUsesPerUser) {
      const [userUsage] = await db
        .select({ count: sql<number>`count(*)` })
        .from(couponUsages)
        .where(and(eq(couponUsages.couponId, coupon.id), eq(couponUsages.userId, userId)));

      const userUsageCount = Number(userUsage?.count || 0);
      if (userUsageCount >= coupon.maxUsesPerUser) {
        return { success: false, error: `You have already used this coupon ${userUsageCount} time(s)` };
      }
    }

    if (coupon.conditions) {
      const couponService = new CouponService();
      const conditionsCheck = await couponService.checkUserConditions(userId, coupon.conditions);
      if (!conditionsCheck.success) {
        return { success: false, error: conditionsCheck.message || '' };
      }
    }

    let discountAmount = 0;
    let finalPrice = totalPrice;

    if (coupon.discountType === 'percent') {
      discountAmount = Math.round(totalPrice * (coupon.discountValue / 100));
      finalPrice = totalPrice - discountAmount;
    } else {
      discountAmount = Math.min(coupon.discountValue, totalPrice);
      finalPrice = totalPrice - discountAmount;
    }

    return {
      success: true,
      couponId: coupon.id,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      finalPrice,
      discountAmount,
    };
  }

  async fulfillOrder(tx: any, orderId: string, userId: string, couponId: string | null) {
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));

    for (const item of items) {
      // ── Course ──
      if (item.targetType === 'course') {
        await tx.insert(enrollments).values({
          userId,
          courseId: item.targetId,
          paidPrice: (item.unitPrice ?? 0) - (item.discountAmount ?? 0),
          source: 'purchase',
          status: 'confirmed',
          orderId: orderId,
        });
        await tx
          .update(courses)
          .set({ enrollmentCount: sql`${courses.enrollmentCount} + 1` })
          .where(eq(courses.id, item.targetId));
      }

      // ── Product ──
      else if (item.targetType === 'product') {
        // ── کم کردن stock + showStock اپشن‌ها ──
        if (item.variantOptions?.length) {
          for (const optionId of item.variantOptions) {
            await tx
              .update(productVariantOptions)
              .set({
                stock: sql`${productVariantOptions.stock} - ${item.quantity}`,
                showStock: sql`${productVariantOptions.showStock} - ${item.quantity}`,
              })
              .where(eq(productVariantOptions.id, optionId));
          }
        }

        // ── recalc totalStock و totalShowStock محصول ──
        const stockResult = await tx
          .select({
            totalStock: sql<number>`COALESCE(SUM(${productVariantOptions.stock}), 0)`,
            totalShowStock: sql<number>`COALESCE(SUM(${productVariantOptions.showStock}), 0)`,
          })
          .from(productVariantOptions)
          .innerJoin(productVariants, eq(productVariants.id, productVariantOptions.variantId))
          .where(eq(productVariants.productId, item.targetId));

        await tx
          .update(products)
          .set({
            totalStock: Number(stockResult[0]?.totalStock || 0),
            totalShowStock: Number(stockResult[0]?.totalShowStock || 0),
            updatedAt: new Date(),
          })
          .where(eq(products.id, item.targetId));

        // ── inventory log ──
        await tx.insert(inventoryLogs).values({
          productId: item.targetId,
          type: 'sale',
          quantity: -(item.quantity ?? 0),
          createdBy: userId,
          note: `Order ${orderId}`,
        });
      }

      // ── Subscription ──
      else if (item.targetType === 'subscription') {
        const [plan] = await tx
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, item.targetId))
          .limit(1);

        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(endDate.getDate() + (plan.durationDays ?? 0));

        await tx.insert(userSubscriptions).values({
          userId,
          planId: item.targetId,
          paidPrice: (item.unitPrice ?? 0) - (item.discountAmount ?? 0),
          startDate,
          endDate,
          isActive: true,
        });
      }

      // ── Workshop ──
      else if (item.targetType === 'workshop') {
        await tx.insert(workshopEnrollments).values({
          workshopId: item.targetId,
          userId: userId,
          orderId: orderId,
          paidPrice: (item.unitPrice ?? 0) - (item.discountAmount ?? 0),
          status: 'confirmed',
        });

        await tx
          .update(workshops)
          .set({ currentEnrollment: sql`${workshops.currentEnrollment} + 1` })
          .where(eq(workshops.id, item.targetId));
      }
    }

    // ── کوپن ──
    if (couponId) {
      await tx.insert(couponUsages).values({ couponId, userId, orderId });
      await tx
        .update(coupons)
        .set({ usedCount: sql`${coupons.usedCount} + 1` })
        .where(eq(coupons.id, couponId));
    }

    // ── بروزرسانی totalPurchase کاربر ──
    const [order] = await tx
      .select({ finalPrice: orders.finalPrice })
      .from(orders)
      .where(eq(orders.id, orderId))
      .limit(1);

    if (order) {
      await tx
        .update(users)
        .set({
          totalPurchase: sql`${users.totalPurchase} + ${order.finalPrice}`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
    }
  }

  async verifyAndFulfill(
    method: 'zarinpal' | 'torobpay',
    params: { authority?: string; paymentToken?: string; transactionId?: string }
  ) {
    // ── ۱. پیدا کردن سفارش ──
    let order;

    if (method === 'zarinpal') {
      if (!params.authority) {
        return { success: false, error: 'Authority required' };
      }
      [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.authority, params.authority))
        .limit(1);
    } else {
      if (params.transactionId) {
        [order] = await db
          .select()
          .from(orders)
          .where(eq(orders.torobpayTransactionId, params.transactionId))
          .limit(1);
      }
      if (!order && params.paymentToken) {
        [order] = await db
          .select()
          .from(orders)
          .where(eq(orders.torobpayPaymentToken, params.paymentToken))
          .limit(1);
      }
      if (!order) {
        return { success: false, error: 'transactionId یا paymentToken یافت نشد' };
      }
    }

    if (!order) {
      return { success: false, error: 'سفارش یافت نشد' };
    }

    // ── اگه قبلاً پرداخت شده ──
    if (order.status === 'paid') {
      return {
        success: true,
        data: {
          orderId: order.id,
          refId: order.refId || order.id,
          alreadyPaid: true,
        },
      };
    }

    // ── ۲. تایید پرداخت ──
    const verifyParams: any = { amount: this.toRial(order.finalPrice) };

    if (method === 'zarinpal') {
      verifyParams.authority = params.authority;
    } else {
      verifyParams.paymentToken = order.torobpayPaymentToken;
    }

    const paymentResult = await this.paymentService.verifyPayment(method, verifyParams);

    if (!paymentResult.successful) {
      await db.update(orders)
        .set({
          status: 'cancelled',
          paymentStatus: 'failed',
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));

      return {
        success: false,
        error: paymentResult.error?.message || 'تایید پرداخت ناموفق بود',
      };
    }

    // ── ۳. تسویه (فقط ترب‌پی) ──
    if (method === 'torobpay' && order.torobpayPaymentToken) {
      try {
        const settleResult = await this.paymentService.settlePayment(
          'torobpay',
          order.torobpayPaymentToken
        );
        if (!settleResult.successful) {
          console.error('⚠️ TorobPay settle failed:', settleResult.error);
        }
      } catch (error) {
        console.error('⚠️ TorobPay settle error:', error);
      }
    }

    // ── ۴. بروزرسانی و تکمیل سفارش ──
    const refId = String(
      paymentResult.data?.refId || paymentResult.data?.transactionId || ''
    );

    await db.transaction(async (tx) => {
      await tx.update(orders)
        .set({
          status: 'paid',
          paymentStatus: 'paid',
          refId,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, order.id));

      await this.fulfillOrder(tx, order.id, order.userId, order.couponId);

      // ── 🆕 پاک کردن cart اگه سفارش فیزیکی بوده ──
      const orderItemsList = await tx
        .select()
        .from(orderItems)
        .where(eq(orderItems.orderId, order.id));

      const hasProducts = orderItemsList.some((i) => i.targetType === 'product');

      if (hasProducts) {
        const [cart] = await tx
          .select()
          .from(carts)
          .where(and(
            eq(carts.userId, order.userId),
            eq(carts.projectId, order.projectId)
          ))
          .limit(1);

        if (cart) {
          await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
        }
      }
    });

    return {
      success: true,
      data: {
        orderId: order.id,
        refId,
        alreadyPaid: false,
      },
    };
  }

  private async notifyOrderCreated(order: any, projectId: string) {
    await sendNotification({
      userId: order.userId,
      projectId,
      ...NotificationTemplates.orderCreated(order.id),
      targetType: 'order',
      targetId: order.id,
    });

    const admins = await db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.role, 'admin'));

    const [user] = await db
      .select({ name: users.name })
      .from(users)
      .where(eq(users.id, order.userId))
      .limit(1);

    for (const admin of admins) {
      await sendNotification({
        userId: admin.id,
        projectId,
        ...NotificationTemplates.newOrderForAdmin(order.id, user?.name || 'کاربر'),
        targetType: 'order',
        targetId: order.id,
      });
    }
  }

  private async notifyOrderStatusChanged(order: any, status: string, projectId: string) {
    if (status === 'cancelled') {
      await sendNotification({
        userId: order.userId,
        projectId,
        ...NotificationTemplates.orderCancelled(order.id),
        targetType: 'order',
        targetId: order.id,
      });
    } else {
      await sendNotification({
        userId: order.userId,
        projectId,
        ...NotificationTemplates.orderStatusChanged(order.id, status),
        targetType: 'order',
        targetId: order.id,
      });
    }
  }

  private async notifyCouponUsage(couponId: string, userId: string, projectId: string) {
    const couponService = new CouponService();
    await couponService.notifyCouponUsage(couponId, userId, projectId);
  }

  async create(
    userId: string,
    projectId: string,
    body: CreateOrderBody
  ) {
    // ── ۱. دریافت اطلاعات کاربر ──
    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        email: users.email,
        address: users.address,
        postalCode: users.postalCode,
        city: users.city,
        province: users.province,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) {
      return { success: false, error: 'کاربر یافت نشد' };
    }

    // ── ۲. تعیین items ──
    let items: OrderItem[];

    if (body.fromCart) {
      // ── از cart کاربر بخون ──
      const [cart] = await db
        .select()
        .from(carts)
        .where(and(eq(carts.userId, userId), eq(carts.projectId, projectId)))
        .limit(1);

      if (!cart) {
        return { success: false, error: 'سبد خرید یافت نشد' };
      }

      const cartItemsList = await db
        .select()
        .from(cartItems)
        .where(eq(cartItems.cartId, cart.id));

      if (cartItemsList.length === 0) {
        return { success: false, error: 'سبد خرید خالی است' };
      }

      items = cartItemsList.map((ci) => ({
        targetType: ci.targetType as string,
        targetId: ci.targetId,
        quantity: ci.quantity ?? 1,
        variantOptions: ci.variantOptions || [],
      }));
    } else {
      // ── از body.items ──
      if (!body.items || body.items.length === 0) {
        return { success: false, error: 'حداقل یک آیتم لازم است' };
      }
      items = body.items;
    }

    // ── ۳. حل آیتم‌ها ──
    const itemsResult = await this.resolveItems(projectId, userId, items);
    if (!itemsResult.success) return itemsResult;
    const { resolvedItems, totalPrice } = itemsResult;

    // ── ۴. کوپن ──
    let couponDiscount = 0;
    let couponId: string | null = null;
    let couponCode: string | null = null;
    let finalPriceWithCoupon = totalPrice;

    if (body.couponCode) {
      couponCode = body.couponCode;
      const couponResult = await this.resolveCoupon(projectId, userId, body.couponCode, totalPrice);
      if (!couponResult.success) return couponResult;

      couponId = couponResult.couponId;
      couponDiscount = couponResult.discountAmount;
      finalPriceWithCoupon = couponResult.finalPrice;
    }

    const finalPrice = Math.max(0, finalPriceWithCoupon);
    const discountAmount = resolvedItems.reduce((s, i) => s + (i.discountAmount ?? 0), 0);

    // ── ۵. حل اطلاعات ارسال ──
    let shippingInfo = {
      address: body.address || null,
      postalCode: body.postalCode || null,
      city: body.city || null,
      province: body.province || null,
    };

    if (body.useAccountAddress) {
      shippingInfo = {
        address: user.address || null,
        postalCode: user.postalCode || null,
        city: user.city || null,
        province: user.province || null,
      };
    }

    // ── ۶. بررسی آدرس برای محصول فیزیکی ──
    const hasPhysicalItems = resolvedItems.some(i => i.targetType === 'product');

    if (hasPhysicalItems && !shippingInfo.address) {
      return {
        success: false,
        error: 'آدرس ارسال الزامی است'
      };
    }

    // ── ۷. Manual Payment ──
    if (body.paymentMethod === 'manual') {
      const order = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(orders)
          .values({
            userId,
            projectId,
            status: 'paid',
            totalPrice,
            discountAmount,
            couponDiscount,
            finalPrice,
            paymentMethod: 'manual',
            paymentStatus: 'paid',
            couponId,
            address: shippingInfo.address,
            postalCode: shippingInfo.postalCode,
            city: shippingInfo.city,
            province: shippingInfo.province,
            notes: body.notes || null,
          })
          .returning();

        for (const item of resolvedItems) {
          await tx.insert(orderItems).values({
            orderId: created.id,
            targetType: item.targetType as any,
            targetId: item.targetId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discountAmount: item.discountAmount,
            variantOptions: item.variantOptions || [],
          });
        }

        await this.fulfillOrder(tx, created.id, userId, couponId);

        if (hasPhysicalItems) {
          const [cart] = await tx
            .select()
            .from(carts)
            .where(and(eq(carts.userId, userId), eq(carts.projectId, projectId)))
            .limit(1);
          if (cart) {
            await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
          }
        }

        return created;
      });

      await this.notifyOrderCreated(order, projectId);
      if (couponId && couponCode) {
        await this.notifyCouponUsage(couponId, userId, projectId);
      }

      return { success: true, data: order, message: 'Order completed' };
    }

    // ── ۸. ZarinPal ──
    if (body.paymentMethod === 'zarinpal') {
      const order = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(orders)
          .values({
            userId,
            projectId,
            status: 'pending',
            totalPrice,
            discountAmount,
            couponDiscount,
            finalPrice,
            paymentMethod: 'zarinpal',
            paymentStatus: 'pending',
            couponId,
            address: shippingInfo.address,
            postalCode: shippingInfo.postalCode,
            city: shippingInfo.city,
            province: shippingInfo.province,
            notes: body.notes || null,
          })
          .returning();

        for (const item of resolvedItems) {
          await tx.insert(orderItems).values({
            orderId: created.id,
            targetType: item.targetType as any,
            targetId: item.targetId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discountAmount: item.discountAmount,
            variantOptions: item.variantOptions || [],
          });
        }

        return created;
      });

      const paymentResult = await this.paymentService.createPayment('zarinpal', {
        amount: this.toRial(finalPrice),
        mobile: user.phone ?? undefined,
        description: `پرداخت سفارش ${order.id}`,
        userId: userId,
        orderId: order.id,
        returnURL: process.env.ZARINPAL_CALLBACK_URL || '',
      });

      if (!paymentResult.successful) {
        await db
          .update(orders)
          .set({ status: 'cancelled', paymentStatus: 'failed' })
          .where(eq(orders.id, order.id));

        return {
          success: false,
          error: paymentResult.error?.message || 'خطا در ایجاد پرداخت زرین‌پال',
        };
      }

      await db
        .update(orders)
        .set({ authority: paymentResult.data?.authority || null })
        .where(eq(orders.id, order.id));

      await this.notifyOrderCreated(order, projectId);
      if (couponId && couponCode) {
        await this.notifyCouponUsage(couponId, userId, projectId);
      }

      return {
        success: true,
        data: { orderId: order.id, paymentURL: paymentResult.data?.paymentUrl },
        message: 'Redirect to ZarinPal payment',
      };
    }

    // ── ۹. TorobPay ──
    if (body.paymentMethod === 'torobpay') {
      if (!user.phone) {
        return { success: false, error: 'شماره موبایل کاربر برای پرداخت ترب‌پی الزامی است' };
      }

      const order = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(orders)
          .values({
            userId,
            projectId,
            status: 'pending',
            totalPrice,
            discountAmount,
            couponDiscount,
            finalPrice,
            paymentMethod: 'torobpay',
            paymentStatus: 'pending',
            couponId,
            address: shippingInfo.address,
            postalCode: shippingInfo.postalCode,
            city: shippingInfo.city,
            province: shippingInfo.province,
            notes: body.notes || null,
          })
          .returning();

        for (const item of resolvedItems) {
          await tx.insert(orderItems).values({
            orderId: created.id,
            targetType: item.targetType as any,
            targetId: item.targetId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            discountAmount: item.discountAmount,
            variantOptions: item.variantOptions || [],
          });
        }

        return created;
      });

      const itemsTotal = resolvedItems.reduce(
        (sum, item) => sum + (item.unitPrice * item.quantity) - item.discountAmount,
        0
      );

      const cartList = [{
        cartId: `CART-${order.id}`,
        totalAmount: this.toRial(itemsTotal),
        taxAmount: 0,
        shippingAmount: 0,
        isTaxIncluded: false,
        isShipmentIncluded: true,
        cartItems: resolvedItems.map((item, index) => ({
          id: `${item.targetType}-${item.targetId}`,
          name: item.title || `آیتم ${index + 1}`,
          count: item.quantity || 1,
          amount: this.toRial((item.unitPrice * item.quantity) - item.discountAmount),
          category: item.targetType,
          commissionType: 0,
        })),
      }];

      const transactionId = `ORDER-${order.id}-${Date.now()}`;

      const paymentResult = await this.paymentService.createPayment('torobpay', {
        amount: this.toRial(finalPrice),
        mobile: user.phone,
        description: `پرداخت سفارش ${order.id}`,
        userId: userId,
        orderId: order.id,
        returnURL: process.env.TOROBPAY_CALLBACK_URL || '',
        transactionId: transactionId,
        customerFullName: user.name,
        cartList: cartList,
        address: shippingInfo.address || '',
        postalCode: shippingInfo.postalCode || '',
      });

      if (!paymentResult.successful) {
        await db
          .update(orders)
          .set({ status: 'cancelled', paymentStatus: 'failed' })
          .where(eq(orders.id, order.id));

        return {
          success: false,
          error: paymentResult.error?.message || 'خطا در ایجاد پرداخت ترب‌پی',
        };
      }

      await db
        .update(orders)
        .set({
          torobpayPaymentToken: paymentResult.data?.paymentToken || null,
          torobpayTransactionId: transactionId,
          authority: paymentResult.data?.paymentToken || null,
          paymentStatus: 'verifying',
        })
        .where(eq(orders.id, order.id));

      await this.notifyOrderCreated(order, projectId);
      if (couponId && couponCode) {
        await this.notifyCouponUsage(couponId, userId, projectId);
      }

      return {
        success: true,
        data: { orderId: order.id, paymentURL: paymentResult.data?.paymentUrl },
        message: 'Redirect to TorobPay payment',
      };
    }

    return { success: false, error: 'Invalid payment method' };
  }

  // ──────────────────────────────────────────────
  // list / myOrders / getById / updateStatus
  // ──────────────────────────────────────────────

  async list(projectId: string, page: number, limit: number, status?: string) {
    const offset = (page - 1) * limit;
    const conditions = [eq(orders.projectId, projectId)];
    if (status) conditions.push(eq(orders.status, status as any));
    const where = and(...conditions);

    const data = await db
      .select({
        id: orders.id,
        projectId: orders.projectId,
        userId: orders.userId,
        status: orders.status,
        totalPrice: orders.totalPrice,
        discountAmount: orders.discountAmount,
        couponDiscount: orders.couponDiscount,
        finalPrice: orders.finalPrice,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        authority: orders.authority,
        refId: orders.refId,
        torobpayPaymentToken: orders.torobpayPaymentToken,
        torobpayTransactionId: orders.torobpayTransactionId,
        couponId: orders.couponId,
        notes: orders.notes,
        address: orders.address,
        postalCode: orders.postalCode,
        city: orders.city,
        province: orders.province,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        user: {
          id: users.id,
          name: users.name,
          phone: users.phone,
          email: users.email,
        },
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset);

    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(where);

    const total = Number(countResult[0]?.count || 0);

    return {
      success: true,
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async myOrders(userId: string, projectId: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const conditions = [eq(orders.userId, userId), eq(orders.projectId, projectId)];
    const where = and(...conditions);

    const data = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(limit)
      .offset(offset);

    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(where);

    const total = Number(countResult[0]?.count || 0);

    return {
      success: true,
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getById(id: string, projectId: string, user: FastifyJWT['user']) {
    const [order] = await db
      .select({
        id: orders.id,
        projectId: orders.projectId,
        userId: orders.userId,
        status: orders.status,
        totalPrice: orders.totalPrice,
        discountAmount: orders.discountAmount,
        couponDiscount: orders.couponDiscount,
        finalPrice: orders.finalPrice,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        authority: orders.authority,
        refId: orders.refId,
        torobpayPaymentToken: orders.torobpayPaymentToken,
        torobpayTransactionId: orders.torobpayTransactionId,
        couponId: orders.couponId,
        notes: orders.notes,
        address: orders.address,
        postalCode: orders.postalCode,
        city: orders.city,
        province: orders.province,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
        user: {
          id: users.id,
          name: users.name,
          phone: users.phone,
          email: users.email,
        },
      })
      .from(orders)
      .leftJoin(users, eq(orders.userId, users.id))
      .where(and(eq(orders.id, id), eq(orders.projectId, projectId)))
      .limit(1);

    if (!order) return { success: false, error: 'Order not found' };
    if (order.userId !== user.id && user.role !== 'admin') {
      return { success: false, error: 'Forbidden' };
    }

    const items = await db
      .select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        targetType: orderItems.targetType,
        targetId: orderItems.targetId,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
        discountAmount: orderItems.discountAmount,
        variantOptions: orderItems.variantOptions,
        createdAt: orderItems.createdAt,
        title: products.title,
        thumbnail: products.thumbnail,
        slug: products.slug,
      })
      .from(orderItems)
      .leftJoin(products, eq(products.id, orderItems.targetId))
      .where(eq(orderItems.orderId, id));

    return { success: true, data: { ...order, items } };
  }

  async updateStatus(id: string, projectId: string, status: string) {
    const [updated] = await db
      .update(orders)
      .set({ status: status as any, updatedAt: new Date() })
      .where(and(eq(orders.id, id), eq(orders.projectId, projectId)))
      .returning();

    if (!updated) return { success: false, error: 'Order not found' };

    await this.notifyOrderStatusChanged(updated, status, projectId);
    return { success: true, data: updated };
  }
}