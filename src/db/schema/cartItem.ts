import {
  pgTable,
  uuid,
  integer,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { carts } from './cart';

export const cartItemTargetTypeEnum = pgEnum('cart_item_target_type', [
  'course',
  'product',
  'subscription',
]);

export const cartItems = pgTable('cart_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  cartId: uuid('cart_id')
    .notNull()
    .references(() => carts.id, { onDelete: 'cascade' }),
  targetType: cartItemTargetTypeEnum('target_type').notNull(),
  targetId: uuid('target_id').notNull(),
  quantity: integer('quantity').default(1),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
