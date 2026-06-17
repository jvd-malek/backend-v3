import {
  pgTable,
  uuid,
  integer,
  varchar,
  text,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { users } from './user';

export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'paid',
  'processing',
  'shipped',
  'delivered',
  'cancelled',
  'refunded',
]);

export const paymentMethodEnum = pgEnum('payment_method', [
  'zarinpal',
  'manual',
]);

export const orders = pgTable('orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  status: orderStatusEnum('status').notNull().default('pending'),
  totalPrice: integer('total_price').notNull(),
  discountAmount: integer('discount_amount').default(0),
  couponDiscount: integer('coupon_discount').default(0),
  finalPrice: integer('final_price').notNull(),
  paymentMethod: paymentMethodEnum('payment_method').notNull(),
  authority: varchar('authority', { length: 255 }),
  refId: varchar('ref_id', { length: 255 }),
  couponId: uuid('coupon_id'),
  notes: text('notes'),
  address: text('address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
