import {
  pgTable,
  uuid,
  integer,
  varchar,
  text,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import { users } from './user.js';
import { projects } from './project.js';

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
  'torobpay',
  'free',
]);

export const paymentStatusEnum = pgEnum('payment_status', [
  'pending',
  'verifying',
  'settling',
  'paid',
  'failed',
  'cancelled',
]);

export const shippingMethodEnum = pgEnum('shipping_method', [
  'pickup',
  'post'
]);

export const orders = pgTable('orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  projectId: uuid('project_id').notNull().references(() => projects.id),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),

  status: orderStatusEnum('status').notNull().default('pending'),
  totalPrice: integer('total_price').notNull(),
  discountAmount: integer('discount_amount').default(0),
  couponDiscount: integer('coupon_discount').default(0),
  finalPrice: integer('final_price').notNull(),

  paymentMethod: paymentMethodEnum('payment_method').notNull(),
  paymentStatus: paymentStatusEnum('payment_status').default('pending'),
  authority: varchar('authority', { length: 255 }),
  refId: varchar('ref_id', { length: 255 }),

  // ── فیلدهای ترب‌پی ──
  torobpayPaymentToken: varchar('torobpay_payment_token', { length: 255 }),
  torobpayTransactionId: varchar('torobpay_transaction_id', { length: 255 }),

  shippingMethod: shippingMethodEnum('shipping_method'),
  shippingCost: integer('shipping_cost').default(0),
  weight: integer('weight'),

  couponId: uuid('coupon_id'),
  notes: text('notes'),
  address: text('address'),
  postalCode: varchar('postal_code', { length: 20 }),
  city: varchar('city', { length: 100 }),
  province: varchar('province', { length: 100 }),

  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (t) => ({
  userIdIdx: t.userId,
  projectIdx: t.projectId,
  statusIdx: t.status,
  authorityIdx: t.authority,
  torobpayPaymentTokenIdx: t.torobpayPaymentToken,
}));