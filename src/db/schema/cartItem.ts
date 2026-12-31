import { primaryId, money } from '../shared/columns.js';
import { minimumCheck, moneyCheck } from '../shared/constraints.js';
import { createdAt } from '../shared/timestamps.js';
import { pgTable, uuid, integer, pgEnum } from 'drizzle-orm/pg-core';
import { carts } from './cart.js';

export const cartItemTargetTypeEnum = pgEnum('cart_item_target_type', [
  'course',
  'product',
  'subscription',
  'workshop',
]);

export const cartItems = pgTable('cart_items', {
  id: primaryId(),
  cartId: uuid('cart_id')
    .notNull()
    .references(() => carts.id, { onDelete: 'cascade' }),
  targetType: cartItemTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  variantOptions: uuid('variant_options').array().default([]),
  quantity: integer('quantity').default(1).notNull(),
  unitPrice: money('unit_price'),
  createdAt: createdAt(),
}, (t) => ({
  quantityCheck: minimumCheck('chk_cart_items_quantity', t.quantity, 1),
  unitPriceCheck: moneyCheck('chk_cart_items_unit_price', t.unitPrice),
}));
