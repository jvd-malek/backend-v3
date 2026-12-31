import { primaryId } from '../shared/columns.js';
import { createdAt } from '../shared/timestamps.js';
import { pgTable, uuid } from 'drizzle-orm/pg-core';
import { coupons } from './coupon.js';
import { users } from './user.js';
import { orders } from './order.js';

export const couponUsages = pgTable('coupon_usages', {
  id: primaryId(),
  couponId: uuid('coupon_id')
    .notNull()
    .references(() => coupons.id, { onDelete: 'cascade' }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id, { onDelete: 'cascade' }),
  createdAt: createdAt(),
});
