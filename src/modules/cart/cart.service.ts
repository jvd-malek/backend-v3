import { db } from '../../db/index';
import { carts, cartItems, products } from '../../db/schema/index';
import { eq, and, sql } from 'drizzle-orm';

export class CartService {
    async getOrCreateCart(userId: string) {
        let [cart] = await db.select().from(carts).where(eq(carts.userId, userId)).limit(1);
        if (!cart) {
            [cart] = await db.insert(carts).values({ userId }).returning();
        }
        return cart;
    }

    async getCart(userId: string) {
        const cart = await this.getOrCreateCart(userId);
        const items = await db
            .select()
            .from(cartItems)
            .where(eq(cartItems.cartId, cart.id))
            .orderBy(cartItems.createdAt);
        return { success: true, data: { ...cart, items } };
    }

    async addItem(userId: string, targetType: string, targetId: string, quantity: number) {
        const cart = await this.getOrCreateCart(userId);

        if (targetType === 'product') {
            const [product] = await db.select().from(products).where(eq(products.id, targetId)).limit(1);
            if (!product) return { success: false, error: 'Product not found' };
            if (product.status !== 'active') return { success: false, error: 'Product is not available' };

            const [existing] = await db
                .select()
                .from(cartItems)
                .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.targetType, targetType as any), eq(cartItems.targetId, targetId)))
                .limit(1);

            const currentQty = existing?.quantity || 0;
            if (currentQty + quantity > product.showStock) {
                return { success: false, error: 'Requested quantity exceeds available stock', available: product.showStock - currentQty };
            }

            if (existing) {
                await db.update(cartItems).set({ quantity: sql`${cartItems.quantity} + ${quantity}` }).where(eq(cartItems.id, existing.id));
            } else {
                await db.insert(cartItems).values({ cartId: cart.id, targetType: targetType as any, targetId, quantity });
            }
        } else {
            const [existing] = await db
                .select()
                .from(cartItems)
                .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.targetType, targetType as any), eq(cartItems.targetId, targetId)))
                .limit(1);

            if (!existing) {
                await db.insert(cartItems).values({ cartId: cart.id, targetType: targetType as any, targetId, quantity: 1 });
            }
        }

        await db.update(carts).set({ updatedAt: new Date() }).where(eq(carts.id, cart.id));
        return this.getCart(userId);
    }

    async mergeItems(userId: string, items: Array<{ targetType: string; targetId: string; quantity: number }>) {
        const cart = await this.getOrCreateCart(userId);

        for (const item of items) {
            const [existing] = await db
                .select()
                .from(cartItems)
                .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.targetType, item.targetType as any), eq(cartItems.targetId, item.targetId)))
                .limit(1);

            if (item.targetType === 'product') {
                const [product] = await db.select().from(products).where(eq(products.id, item.targetId)).limit(1);
                if (!product || product.status !== 'active') continue;

                const currentQty = existing?.quantity || 0;
                const allowedQty = Math.min(item.quantity, product.showStock - currentQty);
                if (allowedQty <= 0) continue;

                if (existing) {
                    await db.update(cartItems).set({ quantity: sql`${cartItems.quantity} + ${allowedQty}` }).where(eq(cartItems.id, existing.id));
                } else {
                    await db.insert(cartItems).values({ cartId: cart.id, targetType: item.targetType as any, targetId: item.targetId, quantity: allowedQty });
                }
            } else {
                if (!existing) {
                    await db.insert(cartItems).values({ cartId: cart.id, targetType: item.targetType as any, targetId: item.targetId, quantity: 1 });
                }
            }
        }

        await db.update(carts).set({ updatedAt: new Date() }).where(eq(carts.id, cart.id));
        return this.getCart(userId);
    }

    async removeItem(userId: string, itemId: string) {
        const cart = await this.getOrCreateCart(userId);
        await db.delete(cartItems).where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
        return this.getCart(userId);
    }

    async clearCart(userId: string) {
        const cart = await this.getOrCreateCart(userId);
        await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
        return { success: true, message: 'Cart cleared' };
    }
}