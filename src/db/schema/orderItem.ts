import {
  pgTable,
  uuid,
  integer,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { orders } from './order.js';

export const orderItemTargetTypeEnum = pgEnum('order_item_target_type', [
  'course',
  'product',
  'subscription',
  'workshop',
]);

export const orderItems = pgTable('order_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  targetType: orderItemTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  variantOptions: uuid('variant_options').array().default([]),
  quantity: integer('quantity').default(1),
  unitPrice: integer('unit_price').notNull(),
  discountAmount: integer('discount_amount').default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});