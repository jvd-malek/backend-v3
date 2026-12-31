import {resolveSku, cartCatalog} from '../../shared/sku.js';
import { discountInToman } from '../../shared/money.js';
import { db } from '../../db/index.js';
import {
  carts,
  cartItems,
  products,
} from '../../db/schema/index.js';
import { eq, and, sql } from 'drizzle-orm';

export class CartService {

  // ──────────────────────────────────────────
  // Helpers
  // ──────────────────────────────────────────

  /**
   * ساخت string آرایه PostgreSQL از UUIDها
   * فرمت: {"uuid1","uuid2"}
   */
  private buildUuidArrayLiteral(ids: string[]): string {
    if (!ids || ids.length === 0) return '{}';
    const escaped = ids.map((id) => `"${id.replace(/"/g, '\\"')}"`);
    return `{${escaped.join(',')}}`;
  }

  // ──────────────────────────────────────────
  // Get or Create Cart
  // ──────────────────────────────────────────

  async getOrCreateCart(userId: string) {
    let [cart] = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, userId))
      .limit(1);

    if (!cart) {
      [cart] = await db.insert(carts).values({ userId }).returning();
    }

    return cart;
  }

  // ──────────────────────────────────────────
  // Get Cart
  // ──────────────────────────────────────────

  async getCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const items = await db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, cart.id))
      .orderBy(cartItems.createdAt);

    const catalog = await cartCatalog(items.map(item=>item.targetId));
    const itemsWithDetails = items.map(item => {
        if (item.targetType !== 'product' || (item.variantOptions?.length ?? 0)>1) return null;
        const row = catalog.get(item.targetId + ':' + (item.variantOptions?.[0] ?? ''));
        if (!row) return null;
        const {product,sku} = row;
        const basePrice = sku.price;
        const maxQuantity = sku.showStock;
        const selectedOptions = [{ optionId:sku.id, optionValue:sku.value, variantName:sku.name,
          price:sku.price, sku:sku.sku, weightGrams:sku.weightGrams, showStock:sku.showStock }];

        const discountActive =
          product.discountPercent &&
          (!product.discountExpiresAt || new Date() < product.discountExpiresAt);

        const originalPrice = basePrice;
        let finalPrice = basePrice;
        if (discountActive && product.discountPercent) {
          finalPrice = basePrice - discountInToman(basePrice, product.discountPercent);
        }

        return {
          id: item.id,
          cartId: item.cartId,
          targetType: item.targetType,
          targetId: item.targetId,
          quantity: item.quantity ?? 0,
          variantOptions: item.variantOptions || [],
          createdAt: item.createdAt,
          // ── اطلاعات محصول ──
          title: product.title,
          slug: product.slug,
          thumbnail: product.thumbnail,
          status: product.status,
          discountPercent: discountActive ? product.discountPercent : null,
          // ── قیمت‌ها ──
          unitPrice: finalPrice,
          originalPrice,
          totalPrice: finalPrice * (item.quantity ?? 0),
          maxQuantity,
          // ── جزئیات options ──
          selectedOptions,
        };
      });

    const validItems = itemsWithDetails.filter(
      (i): i is NonNullable<typeof i> => i !== null
    );

    return {
      success: true,
      data: {
        ...cart,
        items: validItems,
      },
    };
  }

  // ──────────────────────────────────────────
  // Add Item
  // ──────────────────────────────────────────

  async addItem(
    userId: string,
    targetType: string,
    targetId: string,
    quantity: number,
    variantOptions?: string[]
  ) {
    // ── فقط محصول ──
    if (targetType !== 'product') {
      return {
        success: false,
        error: 'Only products can be added to cart',
      };
    }
    const cart = await this.getOrCreateCart(userId);

    const [product] = await db
      .select()
      .from(products)
      .where(eq(products.id, targetId))
      .limit(1);

    if (!product) return { success: false, error: 'Product not found' };
    if (product.status !== 'active') {
      return { success: false, error: 'Product is not available' };
    }

    // ── محاسبه maxQuantity ──
    const sku = await resolveSku(product.id,variantOptions);
    if (!sku || !Number.isSafeInteger(quantity) || quantity < 1) return {success:false,error:'Invalid SKU or quantity'};
    variantOptions = [sku.id];
    const maxQuantity = sku.showStock;
    if (quantity > maxQuantity) {
      return {
        success: false,
        error: 'Requested quantity exceeds available stock',
        available: maxQuantity,
      };
    }

    // ── محاسبه unitPrice ──
    const basePrice = sku.price;
    const discountActive =
      product.discountPercent &&
      (!product.discountExpiresAt || new Date() < product.discountExpiresAt);

    const unitPrice = discountActive && product.discountPercent
      ? basePrice - discountInToman(basePrice, product.discountPercent)
      : basePrice;

    // ── پیدا کردن ردیف موجود ──
    const whereConditions = [
      eq(cartItems.cartId, cart.id),
      eq(cartItems.targetType, 'product'),
      eq(cartItems.targetId, targetId),
    ];

    if (variantOptions && variantOptions.length > 0) {
      const arrayLiteral = this.buildUuidArrayLiteral(variantOptions);
      whereConditions.push(
        sql`${cartItems.variantOptions} @> ${arrayLiteral}::uuid[]`,
        sql`${cartItems.variantOptions} <@ ${arrayLiteral}::uuid[]`
      );
    } else {
      whereConditions.push(
        sql`COALESCE(array_length(${cartItems.variantOptions}, 1), 0) = 0`
      );
    }

    const [existing] = await db
      .select()
      .from(cartItems)
      .where(and(...whereConditions))
      .limit(1);

    if (existing) {
      const currentQty = existing.quantity ?? 0;
      const newQty = currentQty + quantity;

      if (newQty > maxQuantity) {
        return {
          success: false,
          error: 'Requested quantity exceeds available stock',
          available: maxQuantity - currentQty,
        };
      }

      await db
        .update(cartItems)
        .set({
          quantity: newQty,
          unitPrice,
        })
        .where(eq(cartItems.id, existing.id));
    } else {
      const arrayLiteral = this.buildUuidArrayLiteral(variantOptions || []);

      await db.execute(sql`
        INSERT INTO cart_items (
          id, cart_id, target_type, target_id, variant_options, quantity, unit_price, created_at
        )
        VALUES (
          gen_random_uuid(),
          ${cart.id}::uuid,
          'product'::cart_item_target_type,
          ${targetId}::uuid,
          ${arrayLiteral}::uuid[],
          ${quantity},
          ${unitPrice},
          NOW()
        )
      `);
    }

    await db
      .update(carts)
      .set({ updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    return this.getCart(userId);
  }

  // ──────────────────────────────────────────
  // Merge Items (Guest → Logged in)
  // ──────────────────────────────────────────

  async mergeItems(
    userId: string,
    items: Array<{
      targetType: string;
      targetId: string;
      quantity: number;
      variantOptions?: string[];
    }>
  ) {
    const cart = await this.getOrCreateCart(userId);

    for (const item of items) {
      if (item.targetType !== 'product') continue;

      const [product] = await db
        .select()
        .from(products)
        .where(eq(products.id, item.targetId))
        .limit(1);

      if (!product || product.status !== 'active') continue;

      // ── maxQuantity ──
      const sku = await resolveSku(product.id,item.variantOptions);
      if (!sku || !Number.isSafeInteger(item.quantity) || item.quantity < 1) continue;
      item.variantOptions = [sku.id];
      const maxQuantity = sku.showStock;
      const basePrice = sku.price;
      const discountActive =
        product.discountPercent &&
        (!product.discountExpiresAt || new Date() < product.discountExpiresAt);

      const unitPrice = discountActive && product.discountPercent
        ? basePrice - discountInToman(basePrice, product.discountPercent)
        : basePrice;

      // ── پیدا کردن ردیف ──
      const whereConditions = [
        eq(cartItems.cartId, cart.id),
        eq(cartItems.targetType, 'product'),
        eq(cartItems.targetId, item.targetId),
      ];

      if (item.variantOptions && item.variantOptions.length > 0) {
        const arrayLiteral = this.buildUuidArrayLiteral(item.variantOptions);
        whereConditions.push(
          sql`${cartItems.variantOptions} @> ${arrayLiteral}::uuid[]`,
          sql`${cartItems.variantOptions} <@ ${arrayLiteral}::uuid[]`
        );
      } else {
        whereConditions.push(
          sql`COALESCE(array_length(${cartItems.variantOptions}, 1), 0) = 0`
        );
      }

      const [existing] = await db
        .select()
        .from(cartItems)
        .where(and(...whereConditions))
        .limit(1);

      const currentQty = existing?.quantity ?? 0;
      const allowedQty = Math.min(item.quantity, maxQuantity - currentQty);
      if (allowedQty <= 0) continue;

      if (existing) {
        await db
          .update(cartItems)
          .set({
            quantity: sql`${cartItems.quantity} + ${allowedQty}`,
            unitPrice,
          })
          .where(eq(cartItems.id, existing.id));
      } else {
        const arrayLiteral = this.buildUuidArrayLiteral(item.variantOptions || []);

        await db.execute(sql`
          INSERT INTO cart_items (
            id, cart_id, target_type, target_id, variant_options, quantity, unit_price, created_at
          )
          VALUES (
            gen_random_uuid(),
            ${cart.id}::uuid,
            'product'::cart_item_target_type,
            ${item.targetId}::uuid,
            ${arrayLiteral}::uuid[],
            ${allowedQty},
            ${unitPrice},
            NOW()
          )
        `);
      }
    }

    await db
      .update(carts)
      .set({ updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    return this.getCart(userId);
  }

  // ──────────────────────────────────────────
  // Remove Item (یه ردیف خاص)
  // ──────────────────────────────────────────

  async removeItem(userId: string, itemId: string) {
    const cart = await this.getOrCreateCart(userId);

    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));

    return this.getCart(userId);
  }

  // ──────────────────────────────────────────
  // Remove Product (همه ردیف‌های یه محصول)
  // ──────────────────────────────────────────

  async removeProductFromCart(
    userId: string,
    productId: string
  ) {
    const cart = await this.getOrCreateCart(userId);

    await db
      .delete(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cart.id),
          eq(cartItems.targetType, 'product'),
          eq(cartItems.targetId, productId)
        )
      );

    return this.getCart(userId);
  }

  // ──────────────────────────────────────────
  // Update Item Quantity
  // ──────────────────────────────────────────

  async updateItemQuantity(
    userId: string,
    itemId: string,
    quantity: number
  ) {
    const cart = await this.getOrCreateCart(userId);

    const [item] = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
      .limit(1);

    if (!item) return { success: false, error: 'Item not found' };

    // ── محاسبه maxQuantity ──
    const sku = await resolveSku(item.targetId,item.variantOptions);
    if (!sku || !Number.isSafeInteger(quantity) || quantity < 0) return {success:false,error:'Invalid SKU or quantity'};
    const maxQuantity = sku.showStock;
    if (quantity > maxQuantity) {
      return {
        success: false,
        error: 'Requested quantity exceeds available stock',
        available: maxQuantity,
      };
    }

    if (quantity <= 0) {
      await db.delete(cartItems).where(eq(cartItems.id, itemId));
    } else {
      await db
        .update(cartItems)
        .set({ quantity })
        .where(eq(cartItems.id, itemId));
    }

    return this.getCart(userId);
  }

  // ──────────────────────────────────────────
  // Clear Cart
  // ──────────────────────────────────────────

  async clearCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);

    await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));

    return { success: true, message: 'Cart cleared' };
  }
}