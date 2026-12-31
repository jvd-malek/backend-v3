import { primaryId, money } from '../shared/columns.js';
import { minimumCheck, moneyCheck } from '../shared/constraints.js';
import { createdAt } from '../shared/timestamps.js';
import { pgTable, uuid, integer, index, pgEnum } from 'drizzle-orm/pg-core';
import { orders } from './order.js';

export const orderItemTargetTypeEnum = pgEnum('order_item_target_type', [
  'course',
  'product',
  'subscription',
  'workshop',
]);

export const orderItems = pgTable('order_items', {
  id: primaryId(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  targetType: orderItemTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  sku: integer("sku"),
  weightGrams: integer("weight_grams"),
  variantOptions: uuid('variant_options').array().default([]),
  quantity: integer('quantity').default(1).notNull(),
  unitPrice: money('unit_price').notNull(),
  discountAmount: money('discount_amount').default(0).notNull(),
  createdAt: createdAt(),
}, (t) => ({
  byOrder: index('idx_items_by_order').on(t.orderId),
  quantityCheck: minimumCheck('chk_order_items_quantity', t.quantity, 1),
  unitPriceCheck: moneyCheck('chk_order_items_unit_price', t.unitPrice),
  discountAmountCheck: moneyCheck('chk_order_items_discount_amount', t.discountAmount),
}));
