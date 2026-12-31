import { activeCheckout, checkoutKey, deadline, expireReservations, reserve, resume, StockConflict } from './reservation.js';
import {resolveSku,sellSku} from '../../shared/sku.js';
import { shippingAddress } from '../user/address.js';
import { discountInToman, isToman, toRial } from '../../shared/money.js';
import type { SQL } from 'drizzle-orm';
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
  users,
  carts,
  cartItems,
} from '../../db/schema/index.js';
import { eq, and, desc, sql } from 'drizzle-orm';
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
  addressId?: string;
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
  sku?: number;
  weightGrams?: number | null;
  unitPrice: number;
  discountAmount: number;
  title: string;
  variantOptions?: string[];
}

export class OrderService {
  private paymentService = new PaymentService();

  private async resolveItems(
    userId: string,
    items: OrderItem[]
  ): Promise<
    | { success: false; error: string }
    | { success: true; resolvedItems: ResolvedItem[]; totalPrice: number }
  > {
    let totalPrice = 0;
    const resolvedItems: ResolvedItem[] = [];
    const seen = new Set<string>();

    for (const item of items) {
      // ── Course ──
      if (item.targetType === 'course') {
        const [course] = await db
          .select()
          .from(courses)
          .where(eq(courses.id, item.targetId))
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
          discount = discountInToman(price, course.discountPercent);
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
          .where(eq(products.id, item.targetId))
          .limit(1);

        if (!product) return { success: false, error: `Product not found: ${item.targetId}` };
        if (product.status !== 'active') return { success: false, error: `Product is not available: ${product.title}` };

        const sku = await resolveSku(product.id,item.variantOptions);
        if (!sku || seen.has(sku.id) || !Number.isSafeInteger(item.quantity) || item.quantity < 1)
          return {success:false,error:'Invalid or duplicate SKU or quantity'};
        seen.add(sku.id);
        const price = sku.price;
        const maxQuantity = sku.showStock;
        let discount = 0;
        if (item.quantity > maxQuantity) {
          return { success: false, error: `Insufficient stock for: ${product.title}` };
        }

        if (!isToman(price) || !isToman(price * item.quantity)) {
          return { success: false, error: 'Invalid product amount' };
        }
        if (product.discountPercent && (!product.discountExpiresAt || new Date() < product.discountExpiresAt)) {
          discount = discountInToman(price, product.discountPercent);
        }

        totalPrice += (price - discount) * item.quantity;
        resolvedItems.push({
          targetType: 'product',
          targetId: item.targetId,
          quantity: item.quantity,
          unitPrice: price,
          discountAmount: discount * item.quantity,
          title: product.title,
          variantOptions: [sku.id], sku:sku.sku, weightGrams:sku.weightGrams,
        });
      }

      // ── Subscription ──
      else if (item.targetType === 'subscription') {
        const [plan] = await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, item.targetId))
          .limit(1);

        if (!plan) return { success: false, error: 'Subscription plan not found' };
        if (!plan.isActive) return { success: false, error: 'Subscription plan is not active' };

        let price = plan.price ?? 0;
        let discount = 0;
        if (plan.discountPercent) {
          discount = discountInToman(price, plan.discountPercent);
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
          .where(eq(workshops.id, item.targetId))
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
      .where(and(eq(coupons.code, couponCode), eq(coupons.isActive, true)))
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
      discountAmount = discountInToman(totalPrice, coupon.discountValue);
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
    const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId))
      .orderBy(orderItems.targetId,orderItems.sku);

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
        const sku = await sellSku(tx,item.targetId,item.variantOptions,item.quantity);
        // ── inventory log ──
        await tx.insert(inventoryLogs).values({
          productId: item.targetId, sku,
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
    if (order.status === 'paid' || order.paymentStatus === 'paid') {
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
    const verifyParams: any = { amount: toRial(order.finalPrice) };

    if (method === 'zarinpal') {
      verifyParams.authority = params.authority;
    } else {
      verifyParams.paymentToken = order.torobpayPaymentToken;
    }

    if (order.status !== 'pending') return {success:false,error:'Order is no longer pending'};
    if (order.reservationExpiresAt) {
      const [live] = await db.select({id:orders.id}).from(orders)
        .where(and(eq(orders.id,order.id),sql`${orders.reservationExpiresAt}>clock_timestamp()`));
      if (!live) {
        await expireReservations();
        return {success:false,error:'مهلت رزرو پایان یافته است'};
      }
    }
    const paymentResult = await this.paymentService.verifyPayment(method, verifyParams);

    if (!paymentResult.successful) {
      await db.update(orders)
        .set({
          status: 'cancelled',
          paymentStatus: 'failed',
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, order.id),eq(orders.status,'pending'),sql`${orders.paymentStatus} IS DISTINCT FROM 'paid'`));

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
          console.error('⚠️ TorobPay settle failed:');
        }
      } catch (error) {
        console.error('⚠️ TorobPay settle error:');
      }
    }

    // ── ۴. بروزرسانی و تکمیل سفارش ──
    const refId = String(
      paymentResult.data?.refId || paymentResult.data?.transactionId || ''
    );

    const fulfilled = await db.transaction(async (tx) => {
      const [claimed] = await tx.update(orders)
        .set({
          status: 'paid',
          paymentStatus: 'paid',
          refId,
          updatedAt: new Date(),
        })
        .where(and(eq(orders.id, order.id),eq(orders.status,'pending'),sql`${orders.paymentStatus} IS DISTINCT FROM 'paid'`)).returning({id:orders.id});
      if (!claimed) return;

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
          .where(eq(carts.userId, order.userId))
          .limit(1);

        if (cart) {
          await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
        }
      }
      return true;
    });
    if (!fulfilled) {
      const [current] = await db.select({status:orders.paymentStatus}).from(orders).where(eq(orders.id,order.id));
      if (current?.status !== 'paid') return {success:false,error:'Order state changed'};
      return {success:true,data:{orderId:order.id,refId,alreadyPaid:true}};
    }

    return {
      success: true,
      data: {
        orderId: order.id,
        refId,
        alreadyPaid: false,
      },
    };
  }

  private async notifyOrderCreated(order: any) {
    await sendNotification({
      userId: order.userId,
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
        ...NotificationTemplates.newOrderForAdmin(order.id, user?.name || 'کاربر'),
        targetType: 'order',
        targetId: order.id,
      });
    }
  }

  private async notifyOrderStatusChanged(order: any, status: string) {
    if (status === 'cancelled') {
      await sendNotification({
        userId: order.userId,
        ...NotificationTemplates.orderCancelled(order.id),
        targetType: 'order',
        targetId: order.id,
      });
    } else {
      await sendNotification({
        userId: order.userId,
        ...NotificationTemplates.orderStatusChanged(order.id, status),
        targetType: 'order',
        targetId: order.id,
      });
    }
  }

  private async notifyCouponUsage(couponId: string, userId: string) {
    const couponService = new CouponService();
    await couponService.notifyCouponUsage(couponId, userId);
  }

  async create(
    userId: string,
    body: CreateOrderBody
  ) {
    // ── ۱. دریافت اطلاعات کاربر ──
    const [user] = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        email: users.email,
      })
      .from(users)
      .where(and(eq(users.id, userId), eq(users.status, 'active'), sql`${users.deletedAt} IS NULL`))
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
        .where(eq(carts.userId, userId))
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

    const physicalCheckout = body.paymentMethod !== 'manual' && items.some(i=>i.targetType==='product');
    const key = physicalCheckout ? checkoutKey(items,{...body}) : null;
    if (key) {
      await expireReservations();
      const existing = await activeCheckout(userId);
      if (existing) return resume(existing,key);
    }

    // ── ۳. حل آیتم‌ها ──
    const itemsResult = await this.resolveItems(userId, items);
    if (!itemsResult.success) {
      const existing = key && await activeCheckout(userId);
      if (existing && key) return resume(existing,key);
      return itemsResult;
    }
    const { resolvedItems, totalPrice } = itemsResult;
    if (!isToman(totalPrice) || !Number.isSafeInteger(totalPrice * 10)) {
      return { success: false, error: 'Invalid order total' };
    }

    // ── ۴. کوپن ──
    let couponDiscount = 0;
    let couponId: string | null = null;
    let couponCode: string | null = null;
    let finalPriceWithCoupon = totalPrice;

    if (body.couponCode) {
      couponCode = body.couponCode;
      const couponResult = await this.resolveCoupon(userId, body.couponCode, totalPrice);
      if (!couponResult.success) return couponResult;

      couponId = couponResult.couponId;
      couponDiscount = couponResult.discountAmount;
      finalPriceWithCoupon = couponResult.finalPrice;
    }

    const finalPrice = Math.max(0, finalPriceWithCoupon);
    const discountAmount = resolvedItems.reduce((s, i) => s + (i.discountAmount ?? 0), 0);

    // ── ۵. حل اطلاعات ارسال ──
    const hasPhysicalItems = resolvedItems.some(i => i.targetType === 'product');
    let shippingInfo = {
      recipientName: hasPhysicalItems ? user.name || null : null,
      recipientPhone: hasPhysicalItems ? user.phone : null,
      address: body.address || null,
      postalCode: body.postalCode || null,
      city: body.city || null,
      province: body.province || null,
    };

    if (!hasPhysicalItems) {
      shippingInfo = { address: null, city: null, province: null, postalCode: null, recipientName: null, recipientPhone: null };
    } else if (body.addressId || body.useAccountAddress) {
      const saved = await shippingAddress(userId, body.addressId);
      if (!saved) return { success: false, error: 'آدرس یافت نشد' };
      shippingInfo = saved;
    }

    // ── ۶. بررسی آدرس برای محصول فیزیکی ──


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
            status: 'paid',
            totalPrice,
            discountAmount,
            couponDiscount,
            finalPrice,
            paymentMethod: 'manual',
            paymentStatus: 'paid',
            couponId,
            ...shippingInfo,
            notes: body.notes || null,
          })
          .returning();

        for (const item of resolvedItems) {
          await tx.insert(orderItems).values({
            orderId: created.id,
            targetType: item.targetType as any,
            targetId: item.targetId,
            quantity: item.quantity,
            sku:item.sku, weightGrams:item.weightGrams,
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
            .where(eq(carts.userId, userId))
            .limit(1);
          if (cart) {
            await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
          }
        }

        return created;
      });

      await this.notifyOrderCreated(order);
      if (couponId && couponCode) {
        await this.notifyCouponUsage(couponId, userId);
      }

      return { success: true, data: order, message: 'Order completed' };
    }

    const method = body.paymentMethod;
    if (method !== 'zarinpal' && method !== 'torobpay') return {success:false,error:'Invalid payment method'};
    if (method === 'torobpay' && !user.phone) return {success:false,error:'شماره موبایل الزامی است'};

    // No network calls inside the stock transaction.
    const attempt = await db.transaction(async tx => {
      if (key) {
        const existing = await activeCheckout(userId,tx);
        if (existing) return {existing,key};
        await reserve(tx,resolvedItems);
      }
      const [created] = await tx.insert(orders).values({
        userId,status:'pending',totalPrice,discountAmount,couponDiscount,finalPrice,
        paymentMethod:method,paymentStatus:'pending',couponId,...shippingInfo,
        checkoutKey:key,reservationExpiresAt:key ? deadline : null,notes:body.notes || null,
      }).returning();
      await tx.insert(orderItems).values(resolvedItems.map(item=>({
        orderId:created.id,targetType:item.targetType as typeof orderItems.$inferInsert.targetType,
        targetId:item.targetId,quantity:item.quantity,sku:item.sku,weightGrams:item.weightGrams,
        unitPrice:item.unitPrice,discountAmount:item.discountAmount,variantOptions:item.variantOptions ?? [],
      })));
      return {order:created};
    }).catch((error:unknown)=>{
      if (error instanceof StockConflict) return {error:error.message};
      throw error;
    });
    if ('error' in attempt) return {success:false,error:attempt.error};
    if (attempt.existing) return resume(attempt.existing,attempt.key);
    const order = attempt.order;
    const transactionId = `ORDER-${order.id}-${Date.now()}`;
    const pending = and(eq(orders.id,order.id),eq(orders.status,'pending'));
    let paymentResult;
    try {
      if (method === 'zarinpal') {
        paymentResult = await this.paymentService.createPayment(method,{
          amount:toRial(finalPrice),mobile:user.phone ?? undefined,description:`پرداخت سفارش ${order.id}`,
          userId,orderId:order.id,returnURL:process.env.ZARINPAL_CALLBACK_URL || '',
        });
      } else {
        const itemsTotal = resolvedItems.reduce(
          (sum, item) => sum + (item.unitPrice * item.quantity) - item.discountAmount,
          0
        );

        const cartList = [{
          cartId: `CART-${order.id}`,
          totalAmount: toRial(itemsTotal),
          taxAmount: 0,
          shippingAmount: 0,
          isTaxIncluded: false,
          isShipmentIncluded: true,
          cartItems: resolvedItems.map((item, index) => ({
            id: `${item.targetType}-${item.targetId}`,
            name: item.title || `آیتم ${index + 1}`,
            count: item.quantity || 1,
            amount: toRial((item.unitPrice * item.quantity) - item.discountAmount),
            category: item.targetType,
            commissionType: 0,
          })),
        }];

        paymentResult = await this.paymentService.createPayment('torobpay', {
          amount: toRial(finalPrice),
          mobile: user.phone ?? undefined,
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

      }
    } catch {
      paymentResult = undefined;
    }
    const gateway = paymentResult?.data;
    const authority = method==='zarinpal' ? gateway?.authority : gateway?.paymentToken;
    if (!paymentResult?.successful || !gateway?.paymentUrl || !authority) {
      await db.update(orders).set({status:'cancelled',paymentStatus:'failed'}).where(pending);
      return {success:false,error:paymentResult?.error?.message || 'خطا در ایجاد پرداخت'};
    }
    const [ready] = await db.update(orders).set({
      authority,checkoutUrl:key ? gateway.paymentUrl : null,
      ...(method==='torobpay' ? {torobpayPaymentToken:authority,torobpayTransactionId:transactionId,
        paymentStatus:'verifying' as const} : {}),
    }).where(and(pending,sql`(${orders.reservationExpiresAt} IS NULL OR ${orders.reservationExpiresAt}>clock_timestamp())`))
      .returning({id:orders.id});
    if (!ready) return {success:false,error:'مهلت پرداخت پایان یافته است'};
    await this.notifyOrderCreated(order);
    if (couponId && couponCode) await this.notifyCouponUsage(couponId,userId);
    return {success:true,data:{orderId:order.id,paymentURL:gateway.paymentUrl,
      reservationExpiresAt:order.reservationExpiresAt},message:'Redirect to payment'};
  }

  // list / myOrders / getById / updateStatus
  // ──────────────────────────────────────────────

  async list(page: number, limit: number, status?: string) {
    const offset = (page - 1) * limit;
    const conditions: SQL[] = [];
    if (status) conditions.push(eq(orders.status, status as any));
    const where = and(...conditions);

    const data = await db
      .select({
        id: orders.id,
        userId: orders.userId,
        status: orders.status,
        reservationExpiresAt: orders.reservationExpiresAt,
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
        recipientName: orders.recipientName,
        recipientPhone: orders.recipientPhone,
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
      .orderBy(desc(orders.createdAt), orders.id)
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

  async myOrders(userId: string, page: number, limit: number, status?: string) {
    const offset = (page - 1) * limit;
    const conditions = [eq(orders.userId, userId)];
    if (status) conditions.push(eq(orders.status, status as typeof orders.$inferSelect.status));
    const where = and(...conditions);

    const data = await db
      .select()
      .from(orders)
      .where(where)
      .orderBy(desc(orders.createdAt), orders.id)
      .limit(limit)
      .offset(offset);

    const countResult = await db
      .select({ count: sql<number>`count(*)` })
      .from(orders)
      .where(where);

    const total = Number(countResult[0]?.count || 0);

    return {
      success: true,
      data: data.map(({checkoutKey,checkoutUrl,...visible})=>visible),
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async getById(id: string, user: FastifyJWT['user']) {
    const [order] = await db
      .select({
        id: orders.id,
        userId: orders.userId,
        status: orders.status,
        reservationExpiresAt: orders.reservationExpiresAt,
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
        recipientName: orders.recipientName,
        recipientPhone: orders.recipientPhone,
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
      .where(eq(orders.id, id))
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
        variantOptions: orderItems.variantOptions, sku:orderItems.sku, weightGrams:orderItems.weightGrams,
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

  async updateStatus(id: string, status: string) {
    const [updated] = await db
      .update(orders)
      .set({ status: status as typeof orders.$inferSelect.status, updatedAt: new Date() })
      .where(and(eq(orders.id, id),sql`(
        ${orders.reservationExpiresAt} IS NULL OR
        (${orders.status}='pending' AND ${status}='cancelled') OR
        (${orders.paymentStatus}='paid' AND ${status}<>'pending'))`))
      .returning();

    if (!updated) return { success: false, error: 'Order not found' };

    await this.notifyOrderStatusChanged(updated, status);
    const { checkoutKey, checkoutUrl, ...visible } = updated;
    return { success: true, data: visible };
  }
}
