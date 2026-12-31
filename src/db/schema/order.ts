import { sql } from 'drizzle-orm';
import { index, uniqueIndex } from 'drizzle-orm/pg-core';
import { instant } from '../shared/timestamps.js';
import { primaryId, money } from '../shared/columns.js';
import { moneyCheck } from '../shared/constraints.js';
import { timestamps } from '../shared/timestamps.js';
import { pgTable, uuid, integer, varchar, text, pgEnum } from 'drizzle-orm/pg-core';
import { users } from './user.js';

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
  id: primaryId(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),

  status: orderStatusEnum('status').notNull().default('pending'),
  totalPrice: money('total_price').notNull(),
  discountAmount: money('discount_amount').default(0).notNull(),
  couponDiscount: money('coupon_discount').default(0).notNull(),
  finalPrice: money('final_price').notNull(),

  paymentMethod: paymentMethodEnum('payment_method').notNull(),
  paymentStatus: paymentStatusEnum('payment_status').default('pending'),
  authority: varchar('authority', { length: 255 }),
  refId: varchar('ref_id', { length: 255 }),

  // ── فیلدهای ترب‌پی ──
  torobpayPaymentToken: varchar('torobpay_payment_token', { length: 255 }),
  torobpayTransactionId: varchar('torobpay_transaction_id', { length: 255 }),

  shippingMethod: shippingMethodEnum('shipping_method'),
  shippingCost: money('shipping_cost').default(0).notNull(),
  weight: integer('weight'),

  couponId: uuid('coupon_id'),
  reservationExpiresAt: instant('reservation_expires_at'),
  checkoutKey: text('checkout_key'),
  checkoutUrl: text('checkout_url'),
  notes: text('notes'),
  recipientName: varchar('recipient_name', { length: 255 }),
  recipientPhone: varchar('recipient_phone', { length: 11 }),
  address: text('address'),
  postalCode: varchar('postal_code', { length: 20 }),
  city: varchar('city', { length: 100 }),
  province: varchar('province', { length: 100 }),

  ...timestamps(),
}, (t) => ({
  totalPriceCheck: moneyCheck('chk_orders_total_price', t.totalPrice),
  discountAmountCheck: moneyCheck('chk_orders_discount_amount', t.discountAmount),
  couponDiscountCheck: moneyCheck('chk_orders_coupon_discount', t.couponDiscount),
  finalPriceCheck: moneyCheck('chk_orders_final_price', t.finalPrice),
  shippingCostCheck: moneyCheck('chk_orders_shipping_cost', t.shippingCost),
  activeCheckout: uniqueIndex('uq_active_checkout').on(t.userId)
    .where(sql`${t.status} = 'pending' AND ${t.reservationExpiresAt} IS NOT NULL`),
  expiration: index('idx_checkout_expiry').on(t.reservationExpiresAt)
    .where(sql`${t.status} = 'pending' AND ${t.reservationExpiresAt} IS NOT NULL`),
  userIdIdx: t.userId,
  statusIdx: t.status,
  authorityIdx: t.authority,
  torobpayPaymentTokenIdx: t.torobpayPaymentToken,
}));