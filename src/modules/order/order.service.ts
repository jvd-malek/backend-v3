import { db } from '../../db/index';
import {
    orders, orderItems, courses, products, coupons, couponUsages,
    enrollments, inventoryLogs, subscriptions, userSubscriptions,
} from '../../db/schema/index';
import { eq, and, desc, sql } from 'drizzle-orm';
import { createPayment, verifyPayment } from '../../utils/zarinpal';
import type { FastifyJWT } from '@fastify/jwt';

interface OrderItem {
    targetType: string;
    targetId: string;
    quantity: number;
}

interface CreateOrderBody {
    items: OrderItem[];
    paymentMethod: string;
    couponCode?: string;
    address?: string;
    notes?: string;
    mobile?: string;
}

interface ResolvedItem {
    targetType: string;
    targetId: string;
    quantity: number;
    unitPrice: number;
    discountAmount: number;
    title: string;
}

export class OrderService {

    private async resolveItems(userId: string, items: OrderItem[]): Promise<{ success: false; error: string } | { success: true; resolvedItems: ResolvedItem[]; totalPrice: number }> {
        let totalPrice = 0;
        const resolvedItems: ResolvedItem[] = [];

        for (const item of items) {
            if (item.targetType === 'course') {
                const [course] = await db.select().from(courses).where(eq(courses.id, item.targetId)).limit(1);
                if (!course) return { success: false, error: `Course not found: ${item.targetId}` };
                if (!course.isPublished) return { success: false, error: 'Course is not available' };

                const [alreadyEnrolled] = await db
                    .select()
                    .from(enrollments)
                    .where(and(eq(enrollments.userId, userId), eq(enrollments.courseId, item.targetId)))
                    .limit(1);
                if (alreadyEnrolled) return { success: false, error: `Already enrolled in: ${course.title}` };

                let price = course.price;
                let discount = 0;
                if (course.discountPercent && course.discountExpiresAt && new Date() < course.discountExpiresAt) {
                    discount = Math.round(price * course.discountPercent / 100);
                    price = price - discount;
                }

                totalPrice += price;
                resolvedItems.push({ targetType: 'course', targetId: item.targetId, quantity: 1, unitPrice: course.price, discountAmount: discount, title: course.title });

            } else if (item.targetType === 'product') {
                const [product] = await db.select().from(products).where(eq(products.id, item.targetId)).limit(1);
                if (!product) return { success: false, error: `Product not found: ${item.targetId}` };
                if (product.status !== 'active') return { success: false, error: `Product is not available: ${product.title}` };
                if (item.quantity > product.showStock) return { success: false, error: `Insufficient stock for: ${product.title}` };

                let price = product.price;
                let discount = 0;
                if (product.discountPercent && product.discountExpiresAt && new Date() < product.discountExpiresAt) {
                    discount = Math.round(price * product.discountPercent / 100);
                    price = price - discount;
                }

                totalPrice += price * item.quantity;
                resolvedItems.push({ targetType: 'product', targetId: item.targetId, quantity: item.quantity, unitPrice: product.price, discountAmount: discount * item.quantity, title: product.title });

            } else if (item.targetType === 'subscription') {
                const [plan] = await db.select().from(subscriptions).where(eq(subscriptions.id, item.targetId)).limit(1);
                if (!plan) return { success: false, error: 'Subscription plan not found' };
                if (!plan.isActive) return { success: false, error: 'Subscription plan is not active' };

                let price = plan.price;
                let discount = 0;
                if (plan.discountPercent) {
                    discount = Math.round(price * plan.discountPercent / 100);
                    price = price - discount;
                }

                totalPrice += price;
                resolvedItems.push({ targetType: 'subscription', targetId: item.targetId, quantity: 1, unitPrice: plan.price, discountAmount: discount, title: plan.name });
            }
        }

        return { success: true, resolvedItems, totalPrice };
    }

    private async resolveCoupon(userId: string, couponCode: string, totalPrice: number): Promise<{ success: false; error: string } | { success: true; couponId: string; couponDiscount: number }> {
        const [coupon] = await db
            .select()
            .from(coupons)
            .where(and(eq(coupons.code, couponCode), eq(coupons.isActive, true)))
            .limit(1);

        if (!coupon) return { success: false, error: 'Invalid coupon code' };
        if (coupon.expiresAt && coupon.expiresAt < new Date()) return { success: false, error: 'Coupon has expired' };
        if (coupon.maxUses && (coupon.usedCount ?? 0) >= coupon.maxUses) return { success: false, error: 'Coupon usage limit reached' };

        const [alreadyUsed] = await db
            .select()
            .from(couponUsages)
            .where(and(eq(couponUsages.couponId, coupon.id), eq(couponUsages.userId, userId)))
            .limit(1);
        if (alreadyUsed) return { success: false, error: 'You have already used this coupon' };

        return { success: true, couponId: coupon.id, couponDiscount: Math.round(totalPrice * coupon.discountPercent / 100) };
    }

    private async fulfillOrder(tx: any, orderId: string, userId: string, couponId: string | null) {
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));

        for (const item of items) {
            if (item.targetType === 'course') {
                await tx.insert(enrollments).values({
                    userId,
                    courseId: item.targetId,
                    paidPrice: item.unitPrice - item.discountAmount,
                    source: 'purchase',
                });
                await tx.update(courses)
                    .set({ enrollmentCount: sql`${courses.enrollmentCount} + 1` })
                    .where(eq(courses.id, item.targetId));

            } else if (item.targetType === 'product') {
                await tx.update(products)
                    .set({ showStock: sql`${products.showStock} - ${item.quantity}` })
                    .where(eq(products.id, item.targetId));

                const [updated] = await tx
                    .select({ showStock: products.showStock, stock: products.stock })
                    .from(products)
                    .where(eq(products.id, item.targetId))
                    .limit(1);

                if (updated.showStock === 0 && updated.stock > 0) {
                    await tx.update(products)
                        .set({ showStock: sql`${products.showStock} + 1`, stock: sql`${products.stock} - 1` })
                        .where(eq(products.id, item.targetId));
                }

                await tx.insert(inventoryLogs).values({
                    productId: item.targetId,
                    type: 'sale',
                    quantity: -item.quantity,
                    createdBy: userId,
                    note: `Order ${orderId}`,
                });

            } else if (item.targetType === 'subscription') {
                const [plan] = await tx.select().from(subscriptions).where(eq(subscriptions.id, item.targetId)).limit(1);
                const startDate = new Date();
                const endDate = new Date();
                endDate.setDate(endDate.getDate() + plan.durationDays);

                await tx.insert(userSubscriptions).values({
                    userId,
                    planId: item.targetId,
                    paidPrice: item.unitPrice - item.discountAmount,
                    startDate,
                    endDate,
                    isActive: true,
                });
            }
        }

        if (couponId) {
            await tx.insert(couponUsages).values({ couponId, userId, orderId });
            await tx.update(coupons)
                .set({ usedCount: sql`${coupons.usedCount} + 1` })
                .where(eq(coupons.id, couponId));
        }
    }

    async create(userId: string, body: CreateOrderBody) {
        const itemsResult = await this.resolveItems(userId, body.items);
        if (!itemsResult.success) return itemsResult;
        const { resolvedItems, totalPrice } = itemsResult;

        let couponDiscount = 0;
        let couponId: string | null = null;
        if (body.couponCode) {
            const couponResult = await this.resolveCoupon(userId, body.couponCode, totalPrice);
            if (!couponResult.success) return couponResult;
            couponDiscount = couponResult.couponDiscount;
            couponId = couponResult.couponId;
        }

        const finalPrice = Math.max(0, totalPrice - couponDiscount);
        const discountAmount = resolvedItems.reduce((s, i) => s + i.discountAmount, 0);

        if (body.paymentMethod === 'manual') {
            const order = await db.transaction(async (tx) => {
                const [created] = await tx.insert(orders).values({
                    userId, status: 'paid', totalPrice, discountAmount,
                    couponDiscount, finalPrice, paymentMethod: 'manual',
                    couponId, address: body.address || null, notes: body.notes || null,
                }).returning();

                for (const item of resolvedItems) {
                    await tx.insert(orderItems).values({
                        orderId: created.id, targetType: item.targetType as any,
                        targetId: item.targetId, quantity: item.quantity,
                        unitPrice: item.unitPrice, discountAmount: item.discountAmount,
                    });
                }

                await this.fulfillOrder(tx, created.id, userId, couponId);
                return created;
            });

            return { success: true, data: order, message: 'Order completed' };
        }

        // زرین‌پال
        const order = await db.transaction(async (tx) => {
            const [created] = await tx.insert(orders).values({
                userId, status: 'pending', totalPrice, discountAmount,
                couponDiscount, finalPrice, paymentMethod: 'zarinpal',
                couponId, address: body.address || null, notes: body.notes || null,
            }).returning();

            // آیتم‌ها رو الان insert میکنیم
            for (const item of resolvedItems) {
                await tx.insert(orderItems).values({
                    orderId: created.id, targetType: item.targetType as any,
                    targetId: item.targetId, quantity: item.quantity,
                    unitPrice: item.unitPrice, discountAmount: item.discountAmount,
                });
            }

            return created;
        });

        const payment = await createPayment({
            amountInRial: finalPrice,
            mobile: body.mobile,
            desc: `پرداخت سفارش ${order.id}`,
        });

        await db.update(orders).set({ authority: payment.authority }).where(eq(orders.id, order.id));

        return { success: true, data: { orderId: order.id, paymentURL: payment.paymentURL }, message: 'Redirect to payment' };
    }

    async verify(authority: string) {
        const [order] = await db
            .select()
            .from(orders)
            .where(and(eq(orders.authority, authority), eq(orders.status, 'pending')))
            .limit(1);

        if (!order) return { success: false, error: 'Order not found or already processed' };

        const verifyResult = await verifyPayment({ amountInRial: order.finalPrice, authority });

        if (verifyResult.data?.code !== 100 && verifyResult.data?.code !== 101) {
            await db.update(orders).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(orders.id, order.id));
            return { success: false, error: 'Payment failed or cancelled' };
        }

        const refId = String(verifyResult.data.ref_id);

        await db.transaction(async (tx) => {
            await tx.update(orders)
                .set({ status: 'paid', refId, updatedAt: new Date() })
                .where(eq(orders.id, order.id));

            await this.fulfillOrder(tx, order.id, order.userId, order.couponId ?? null);
        });

        return { success: true, data: { orderId: order.id, refId }, message: 'Payment verified successfully' };
    }

    async list(page: number, limit: number, status?: string) {
        const offset = (page - 1) * limit;
        const where = status ? eq(orders.status, status as any) : undefined;
        const data = await db.select().from(orders).where(where).orderBy(desc(orders.createdAt)).limit(limit).offset(offset);
        return { success: true, data };
    }

    async myOrders(userId: string, page: number, limit: number) {
        const offset = (page - 1) * limit;
        const data = await db.select().from(orders).where(eq(orders.userId, userId)).orderBy(desc(orders.createdAt)).limit(limit).offset(offset);
        return { success: true, data };
    }

    async getById(id: string, user: FastifyJWT['user']) {
        const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
        if (!order) return { success: false, error: 'Order not found' };
        if (order.userId !== user.id && user.role !== 'admin') return { success: false, error: 'Forbidden' };
        const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
        return { success: true, data: { ...order, items } };
    }

    async updateStatus(id: string, status: string) {
        const [updated] = await db.update(orders).set({ status: status as any, updatedAt: new Date() }).where(eq(orders.id, id)).returning();
        if (!updated) return { success: false, error: 'Order not found' };
        return { success: true, data: updated };
    }
}