import { db } from '../../db/index.js';
import {
  carts,
  cartItems,
  products,
  productVariants,
  productVariantOptions,
} from '../../db/schema/index.js';
import { eq, and, sql, inArray } from 'drizzle-orm';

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

  async getOrCreateCart(userId: string, projectId: string) {
    let [cart] = await db
      .select()
      .from(carts)
      .where(and(eq(carts.userId, userId), eq(carts.projectId, projectId)))
      .limit(1);

    if (!cart) {
      [cart] = await db.insert(carts).values({ userId, projectId }).returning();
    }

    return cart;
  }

  // ──────────────────────────────────────────
  // Get Cart
  // ──────────────────────────────────────────

  async getCart(userId: string, projectId: string) {
    console.log("*************************************");
    
    const cart = await this.getOrCreateCart(userId, projectId);
    const items = await db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, cart.id))
      .orderBy(cartItems.createdAt);

    const itemsWithDetails = await Promise.all(
      items.map(async (item) => {
        if (item.targetType !== 'product') return null;

        const [product] = await db
          .select()
          .from(products)
          .where(eq(products.id, item.targetId))
          .limit(1);

        if (!product) return null;

        let basePrice = product.price ?? 0;
        let maxQuantity = product.totalShowStock ?? 0;
        let selectedOptions: Array<{
          optionId: string;
          optionValue: string;
          variantName: string;
          priceModifier: number;
          showStock: number;
        }> = [];

        if (item.variantOptions?.length) {
          const options = await db
            .select({
              optionId: productVariantOptions.id,
              optionValue: productVariantOptions.value,
              priceModifier: productVariantOptions.priceModifier,
              showStock: productVariantOptions.showStock,
              variantName: productVariants.name,
              variantIsDefault: productVariants.isDefault,
            })
            .from(productVariantOptions)
            .innerJoin(
              productVariants,
              eq(productVariants.id, productVariantOptions.variantId)
            )
            .where(inArray(productVariantOptions.id, item.variantOptions));

          const totalModifier = options.reduce(
            (sum, opt) => sum + (opt.priceModifier ?? 0),
            0
          );
          basePrice += totalModifier;

          const minStock = Math.min(...options.map((opt) => opt.showStock ?? 0));
          maxQuantity = minStock;

          selectedOptions = options.map((o) => ({
            optionId: o.optionId,
            optionValue: o.optionValue,
            variantName: o.variantName,
            priceModifier: o.priceModifier ?? 0,
            showStock: o.showStock ?? 0,
          }));
        }

        const discountActive =
          product.discountPercent &&
          (!product.discountExpiresAt || new Date() < product.discountExpiresAt);

        const originalPrice = basePrice;
        let finalPrice = basePrice;
        if (discountActive && product.discountPercent) {
          finalPrice = Math.round(basePrice * (1 - product.discountPercent / 100));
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
      })
    );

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
    projectId: string,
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

    const cart = await this.getOrCreateCart(userId, projectId);

    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, targetId), eq(products.projectId, projectId)))
      .limit(1);

    if (!product) return { success: false, error: 'Product not found' };
    if (product.status !== 'active') {
      return { success: false, error: 'Product is not available' };
    }

    // ── محاسبه maxQuantity ──
    let maxQuantity = product.totalShowStock ?? 0;

    if (variantOptions?.length) {
      const options = await db
        .select()
        .from(productVariantOptions)
        .where(inArray(productVariantOptions.id, variantOptions));

      const minStock = Math.min(...options.map((opt) => opt.showStock ?? 0));
      maxQuantity = minStock;
    }

    if (quantity > maxQuantity) {
      return {
        success: false,
        error: 'Requested quantity exceeds available stock',
        available: maxQuantity,
      };
    }

    // ── محاسبه unitPrice ──
    let basePrice = product.price ?? 0;

    if (variantOptions?.length) {
      const options = await db
        .select()
        .from(productVariantOptions)
        .where(inArray(productVariantOptions.id, variantOptions));

      const totalModifier = options.reduce(
        (sum, opt) => sum + (opt.priceModifier ?? 0),
        0
      );
      basePrice += totalModifier;
    }

    const discountActive =
      product.discountPercent &&
      (!product.discountExpiresAt || new Date() < product.discountExpiresAt);

    const unitPrice = discountActive && product.discountPercent
      ? Math.round(basePrice * (1 - product.discountPercent / 100))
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

    return this.getCart(userId, projectId);
  }

  // ──────────────────────────────────────────
  // Merge Items (Guest → Logged in)
  // ──────────────────────────────────────────

  async mergeItems(
    userId: string,
    projectId: string,
    items: Array<{
      targetType: string;
      targetId: string;
      quantity: number;
      variantOptions?: string[];
    }>
  ) {
    const cart = await this.getOrCreateCart(userId, projectId);

    for (const item of items) {
      if (item.targetType !== 'product') continue;

      const [product] = await db
        .select()
        .from(products)
        .where(and(eq(products.id, item.targetId), eq(products.projectId, projectId)))
        .limit(1);

      if (!product || product.status !== 'active') continue;

      // ── maxQuantity ──
      let maxQuantity = product.totalShowStock ?? 0;

      if (item.variantOptions?.length) {
        const options = await db
          .select()
          .from(productVariantOptions)
          .where(inArray(productVariantOptions.id, item.variantOptions));
        maxQuantity = Math.min(...options.map((opt) => opt.showStock ?? 0));
      }

      // ── unitPrice ──
      let basePrice = product.price ?? 0;

      if (item.variantOptions?.length) {
        const options = await db
          .select()
          .from(productVariantOptions)
          .where(inArray(productVariantOptions.id, item.variantOptions));

        basePrice += options.reduce(
          (sum, opt) => sum + (opt.priceModifier ?? 0),
          0
        );
      }

      const discountActive =
        product.discountPercent &&
        (!product.discountExpiresAt || new Date() < product.discountExpiresAt);

      const unitPrice = discountActive && product.discountPercent
        ? Math.round(basePrice * (1 - product.discountPercent / 100))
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

    return this.getCart(userId, projectId);
  }

  // ──────────────────────────────────────────
  // Remove Item (یه ردیف خاص)
  // ──────────────────────────────────────────

  async removeItem(userId: string, projectId: string, itemId: string) {
    const cart = await this.getOrCreateCart(userId, projectId);

    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));

    return this.getCart(userId, projectId);
  }

  // ──────────────────────────────────────────
  // Remove Product (همه ردیف‌های یه محصول)
  // ──────────────────────────────────────────

  async removeProductFromCart(
    userId: string,
    projectId: string,
    productId: string
  ) {
    const cart = await this.getOrCreateCart(userId, projectId);

    await db
      .delete(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cart.id),
          eq(cartItems.targetType, 'product'),
          eq(cartItems.targetId, productId)
        )
      );

    return this.getCart(userId, projectId);
  }

  // ──────────────────────────────────────────
  // Update Item Quantity
  // ──────────────────────────────────────────

  async updateItemQuantity(
    userId: string,
    projectId: string,
    itemId: string,
    quantity: number
  ) {
    const cart = await this.getOrCreateCart(userId, projectId);

    const [item] = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
      .limit(1);

    if (!item) return { success: false, error: 'Item not found' };

    // ── محاسبه maxQuantity ──
    let maxQuantity = 0;

    if (item.variantOptions?.length) {
      const options = await db
        .select()
        .from(productVariantOptions)
        .where(inArray(productVariantOptions.id, item.variantOptions));

      maxQuantity = Math.min(...options.map((opt) => opt.showStock ?? 0));
    } else {
      const [product] = await db
        .select()
        .from(products)
        .where(eq(products.id, item.targetId))
        .limit(1);

      maxQuantity = product?.totalShowStock ?? 0;
    }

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

    return this.getCart(userId, projectId);
  }

  // ──────────────────────────────────────────
  // Clear Cart
  // ──────────────────────────────────────────

  async clearCart(userId: string, projectId: string) {
    const cart = await this.getOrCreateCart(userId, projectId);

    await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));

    return { success: true, message: 'Cart cleared' };
  }
}